import 'server-only'

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'

import { checkAgentSpend, recordRun } from '../agents/ledger'
import { anthropicClient, hasAnthropicKey } from '../agents/anthropic-client'
import { NO_USAGE } from '../copilot/spend'
import { searchesFrom, usageFrom } from '../niche-scan/stream-leg'
import type { ClientProfile } from '../workspace/client-profile'

import { DRAFT_SCHEMA, parseDraft, type BrandDraft, type FollowUpAnswer } from './draft'
import { officeText } from './extract'
import { BUILDER_SYSTEM, builderPrompt, researchPrompt } from './prompt'
import { answersBrief, type Answers } from './questionnaire'
import { isSocial, normaliseUrl, searchableDomains, type BrandSource } from './sources'

/**
 * One Brand Builder run (D219): optionally search the client's own site and
 * any reference site, then write the draft kit in one structured call.
 *
 * Two calls rather than one because structured output and a server-side
 * search loop do not share a request well; the search call returns notes,
 * and the writing call is held to the schema. Both are checked against the
 * monthly cap first and both go in the run log, as `brand_builder`.
 */

export const BUILDER_MODEL = 'claude-sonnet-5'
const MAX_SEARCHES = 4
const RESEARCH_MAX_TOKENS = 2000
const WRITE_MAX_TOKENS = 4000
const MAX_FILES = 6
export const BRAND_SOURCES_BUCKET = 'brand-sources'

export type BuildResult =
  | { readonly status: 'drafted'; readonly draft: BrandDraft }
  | { readonly status: 'refused' | 'failed'; readonly message: string }

async function fileBlocks(
  service: SupabaseClient,
  sources: readonly BrandSource[],
): Promise<{ blocks: Anthropic.ContentBlockParam[]; notes: string[] }> {
  const blocks: Anthropic.ContentBlockParam[] = []
  const notes: string[] = []
  const files = sources.filter((source) => (source.kind === 'file' || source.kind === 'reference-file') && source.path).slice(0, MAX_FILES)
  for (const source of files) {
    const reference = source.kind === 'reference-file'
    const tag = reference ? 'REFERENCE (someone else, style only)' : 'OWN'
    const { data, error } = await service.storage.from(BRAND_SOURCES_BUCKET).download(source.path as string)
    if (error || !data) {
      notes.push(`- ${tag} file "${source.label}": could not be read`)
      continue
    }
    const bytes = new Uint8Array(await data.arrayBuffer())
    const mime = source.mime ?? data.type
    if (mime === 'application/pdf') {
      blocks.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(bytes).toString('base64') },
        title: `${tag}: ${source.label}`,
      })
      notes.push(`- ${tag} PDF "${source.label}"`)
    } else if (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp') {
      blocks.push({ type: 'text', text: `${tag} image "${source.label}":` })
      blocks.push({ type: 'image', source: { type: 'base64', media_type: mime, data: Buffer.from(bytes).toString('base64') } })
      notes.push(`- ${tag} image "${source.label}"`)
    } else {
      const text = mime.includes('presentationml')
        ? officeText(bytes, 'pptx')
        : mime.includes('wordprocessingml')
          ? officeText(bytes, 'docx')
          : new TextDecoder().decode(bytes).slice(0, 12000)
      if (text.trim()) {
        blocks.push({ type: 'text', text: `${tag} file "${source.label}":\n${text}` })
        notes.push(`- ${tag} file "${source.label}" (text)`)
      } else {
        notes.push(`- ${tag} file "${source.label}": no readable text`)
      }
    }
  }
  return { blocks, notes }
}

export async function runBrandBuilder(input: {
  readonly service: SupabaseClient
  readonly workspaceId: string
  readonly businessName: string
  readonly profile: ClientProfile
  readonly answers: Answers
  readonly sources: readonly BrandSource[]
  readonly followUps: readonly FollowUpAnswer[]
  readonly now?: Date
}): Promise<BuildResult> {
  const { service, workspaceId } = input
  const now = input.now ?? new Date()
  if (!hasAnthropicKey()) {
    return { status: 'failed', message: 'The Brand Builder is not switched on here yet.' }
  }

  const domains = searchableDomains(input.sources)
  const referenceDomains = new Set(
    input.sources
      .filter((source) => source.kind === 'reference-link' && source.url)
      .map((source) => normaliseUrl(source.url as string)?.hostname.replace(/^www\./, ''))
      .filter((domain): domain is string => Boolean(domain)),
  )

  // One cap check for the whole run: both calls, the most searches, the files.
  const spend = await checkAgentSpend(service, workspaceId, BUILDER_MODEL, 60_000, RESEARCH_MAX_TOKENS + WRITE_MAX_TOKENS, now, process.env, {
    maxSearches: domains.length > 0 ? MAX_SEARCHES : 0,
  })
  if (!spend.allowed) {
    await recordRun(service, {
      workspaceId,
      agent: 'brand_builder',
      model: BUILDER_MODEL,
      status: 'refused',
      usage: NO_USAGE,
      searches: 0,
      reason: spend.reason,
    })
    return { status: 'refused', message: spend.message }
  }

  const client = anthropicClient()

  let research: string | null = null
  if (domains.length > 0) {
    try {
      const response = await client.messages.create(
        {
          model: BUILDER_MODEL,
          max_tokens: RESEARCH_MAX_TOKENS,
          messages: [{ role: 'user', content: researchPrompt(domains, referenceDomains) }],
          tools: [
            {
              type: 'web_search_20260209',
              name: 'web_search',
              max_uses: MAX_SEARCHES,
              allowed_domains: [...domains],
            },
          ] as unknown as Anthropic.Messages.ToolUnion[],
        },
        { timeout: 90_000 },
      )
      research =
        response.content
          .filter((block): block is Anthropic.TextBlock => block.type === 'text')
          .map((block) => block.text)
          .join('\n')
          .trim()
          .slice(0, 4000) || null
      await recordRun(service, {
        workspaceId,
        agent: 'brand_builder',
        model: BUILDER_MODEL,
        status: 'ok',
        usage: usageFrom(response.usage),
        searches: searchesFrom(response.content),
        reason: null,
      })
    } catch (error) {
      // The draft can still be written from files and answers; say the sites were not read.
      console.error('[brand-builder] site research failed', error instanceof Error ? error.message : error)
      research = '(The websites could not be read this time; work from the other material.)'
      await recordRun(service, {
        workspaceId,
        agent: 'brand_builder',
        model: BUILDER_MODEL,
        status: 'failed',
        usage: NO_USAGE,
        searches: 0,
        reason: 'reading the websites failed',
      })
    }
  }

  const { blocks, notes } = await fileBlocks(service, input.sources)
  const links = input.sources
    .filter((source) => (source.kind === 'link' || source.kind === 'reference-link') && source.url)
    .map((source) => {
      const url = normaliseUrl(source.url as string)
      return { url: source.url as string, reference: source.kind === 'reference-link', social: url ? isSocial(url) : false }
    })

  const prompt = builderPrompt({
    profile: input.profile,
    businessName: input.businessName,
    answers: answersBrief(input.answers),
    links,
    research,
    followUps: input.followUps,
    fileNotes: notes,
  })

  let response: Anthropic.Message
  try {
    response = await client.messages.create(
      {
        model: BUILDER_MODEL,
        max_tokens: WRITE_MAX_TOKENS,
        output_config: { format: { type: 'json_schema', schema: DRAFT_SCHEMA } },
        system: [{ type: 'text', text: BUILDER_SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: [...blocks, { type: 'text', text: prompt }] }],
      } as Anthropic.MessageCreateParamsNonStreaming,
      { timeout: 120_000 },
    )
  } catch (error) {
    console.error('[brand-builder] the draft call failed', error instanceof Error ? error.message : error)
    await recordRun(service, {
      workspaceId,
      agent: 'brand_builder',
      model: BUILDER_MODEL,
      status: 'failed',
      usage: NO_USAGE,
      searches: 0,
      reason: 'writing the draft failed',
    })
    return { status: 'failed', message: 'The Brand Builder could not finish just now. Try again in a minute.' }
  }

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
  let parsed: unknown = null
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = null
  }
  const draft = parseDraft(parsed)

  await recordRun(service, {
    workspaceId,
    agent: 'brand_builder',
    model: BUILDER_MODEL,
    status: draft ? 'ok' : 'failed',
    usage: usageFrom(response.usage),
    searches: 0,
    reason: draft ? null : 'the draft did not come back in the expected shape',
  })

  if (!draft) return { status: 'failed', message: 'The draft came back incomplete. Try again.' }
  return { status: 'drafted', draft }
}
