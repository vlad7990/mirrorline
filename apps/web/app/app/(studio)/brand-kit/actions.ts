'use server'

import { randomUUID } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { createAgentServiceClient } from '@/lib/agents/service-client'
import { CAPTION_STYLES, parseColors, type CaptionStyle } from '@/lib/brand-kit/kit'
import { draftJson, parseDraft, parseFollowUps } from '@/lib/brand-builder/draft'
import { parseAnswers } from '@/lib/brand-builder/questionnaire'
import { BRAND_SOURCES_BUCKET, runBrandBuilder } from '@/lib/brand-builder/run'
import { checkFile, MAX_SOURCES, normaliseUrl, parseSources, type BrandSource } from '@/lib/brand-builder/sources'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readShellFacts } from '@/lib/workspace/read-shell'

/**
 * The Brand Builder's actions (D219). Every one checks the workspace owner
 * first, then writes with the service client — the table has no write grant
 * (the logo upload's pattern, D185). Nothing here posts, and nothing in a
 * draft reaches an agent until `applyDraftAction`.
 */

export interface BrandActionState {
  readonly status: 'idle' | 'ok' | 'error'
  readonly message: string
}

const NOT_OWNER: BrandActionState = { status: 'error', message: 'Only the workspace owner can change the brand kit.' }
const FAILED: BrandActionState = { status: 'error', message: 'We could not save that just now. Try again in a moment.' }

type Row = Record<string, unknown>

async function loadRow(workspaceId: string): Promise<Row | null | 'missing'> {
  const service = createAgentServiceClient()
  const { data, error } = await service.from('brand_kits').select('*').eq('workspace_id', workspaceId).maybeSingle()
  if (error) return 'missing'
  return (data as Row | null) ?? null
}

async function saveRow(workspaceId: string, patch: Row): Promise<boolean> {
  const service = createAgentServiceClient()
  const { error } = await service
    .from('brand_kits')
    .upsert({ workspace_id: workspaceId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'workspace_id' })
  if (error) console.error('[brand-kit] save failed', error.message)
  return !error
}

function done(message: string): BrandActionState {
  revalidatePath('/app/brand-kit')
  return { status: 'ok', message }
}

async function sourcesOf(workspaceId: string): Promise<readonly BrandSource[] | null> {
  const row = await loadRow(workspaceId)
  if (row === 'missing') return null
  return parseSources(row?.sources)
}

export async function addLinkAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  const url = normaliseUrl(String(formData.get('url') ?? ''))
  if (!url) return { status: 'error', message: 'That does not look like a web address.' }
  const reference = formData.get('reference') === 'yes'
  const sources = await sourcesOf(workspace.id)
  if (sources === null) return FAILED
  if (sources.length >= MAX_SOURCES) return { status: 'error', message: `Up to ${MAX_SOURCES} sources. Remove one first.` }
  if (sources.some((source) => source.url === url.toString())) return { status: 'error', message: 'That link is already in the list.' }
  const next: BrandSource = {
    id: randomUUID(),
    kind: reference ? 'reference-link' : 'link',
    label: url.hostname.replace(/^www\./, '') + (url.pathname !== '/' ? url.pathname : ''),
    url: url.toString(),
    addedAt: new Date().toISOString(),
  }
  return (await saveRow(workspace.id, { sources: [...sources, next] })) ? done('Added.') : FAILED
}

export async function addFileAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  const file = formData.get('file')
  if (!(file instanceof File)) return { status: 'error', message: 'Choose a file first.' }
  const check = checkFile(file)
  if (!check.ok) return { status: 'error', message: check.message }
  const reference = formData.get('reference') === 'yes'
  const sources = await sourcesOf(workspace.id)
  if (sources === null) return FAILED
  if (sources.length >= MAX_SOURCES) return { status: 'error', message: `Up to ${MAX_SOURCES} sources. Remove one first.` }

  const service = createAgentServiceClient()
  const path = `${workspace.id}/${randomUUID()}.${check.extension}`
  const stored = await service.storage.from(BRAND_SOURCES_BUCKET).upload(path, file, { contentType: check.mime, upsert: false })
  if (stored.error) {
    console.error('[brand-kit] upload failed', stored.error.message)
    return FAILED
  }
  const next: BrandSource = {
    id: randomUUID(),
    kind: reference ? 'reference-file' : 'file',
    label: file.name.slice(0, 120),
    path,
    mime: check.mime,
    addedAt: new Date().toISOString(),
  }
  if (!(await saveRow(workspace.id, { sources: [...sources, next] }))) {
    await service.storage.from(BRAND_SOURCES_BUCKET).remove([path])
    return FAILED
  }
  return done('Uploaded.')
}

export async function removeSourceAction(id: string): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  const sources = await sourcesOf(workspace.id)
  if (sources === null) return FAILED
  const gone = sources.find((source) => source.id === id)
  if (!gone) return done('Removed.')
  if (gone.path?.startsWith(`${workspace.id}/`)) {
    await createAgentServiceClient().storage.from(BRAND_SOURCES_BUCKET).remove([gone.path])
  }
  return (await saveRow(workspace.id, { sources: sources.filter((source) => source.id !== id) })) ? done('Removed.') : FAILED
}

export async function saveAnswersAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  let raw: unknown = {}
  try {
    raw = JSON.parse(String(formData.get('answers') ?? '{}'))
  } catch {
    return { status: 'error', message: 'Those answers could not be read.' }
  }
  const row = await loadRow(workspace.id)
  if (row === 'missing') return FAILED
  const previous = (row?.answers as Record<string, unknown> | undefined) ?? {}
  const answers = { ...parseAnswers(raw), followUps: parseFollowUps(previous.followUps) }
  return (await saveRow(workspace.id, { answers })) ? done('Answers saved.') : FAILED
}

/**
 * Run the Brand Builder. Follow-up answers, when sent, are kept with the
 * questionnaire so the next run reads them too.
 */
export async function buildKitAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  const row = await loadRow(workspace.id)
  if (row === 'missing') return { status: 'error', message: 'The brand kit is not switched on yet.' }

  const stored = (row?.answers as Record<string, unknown> | undefined) ?? {}
  let incoming: unknown = []
  try {
    incoming = JSON.parse(String(formData.get('followUps') ?? '[]'))
  } catch {
    incoming = []
  }
  const followUps = [...parseFollowUps(stored.followUps), ...parseFollowUps(incoming)].slice(-9)
  const answers = parseAnswers(stored)
  const sources = parseSources(row?.sources)

  if (sources.length === 0 && Object.keys(answers).length === 0 && followUps.length === 0) {
    return { status: 'error', message: 'Give the Brand Builder something first: a link, a file, or a few answers.' }
  }

  const [profile, shell] = await Promise.all([readClientProfile(), readShellFacts()])
  const result = await runBrandBuilder({
    service: createAgentServiceClient(),
    workspaceId: workspace.id,
    businessName: profile.brandName ?? shell.workspaceName,
    profile,
    answers,
    sources,
    followUps,
  })
  if (result.status !== 'drafted') return { status: 'error', message: result.message }

  const saved = await saveRow(workspace.id, {
    answers: { ...answers, followUps },
    draft: draftJson(result.draft),
    draft_questions: result.draft.questions,
    draft_at: new Date().toISOString(),
  })
  return saved ? done('Your draft kit is ready below.') : FAILED
}

const APPLY_FIELDS = ['colors', 'fonts', 'caption', 'voice', 'always', 'never', 'tagline', 'cta', 'intro'] as const
type ApplyField = (typeof APPLY_FIELDS)[number]

/** Apply the parts of the draft the client ticked. Never-words join their profile's avoid list. */
export async function applyDraftAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  const row = await loadRow(workspace.id)
  if (row === 'missing' || row === null) return FAILED
  const draft = parseDraft(row.draft)
  if (!draft) return { status: 'error', message: 'There is no draft to apply.' }
  const picked = new Set(formData.getAll('field').map(String).filter((field): field is ApplyField => APPLY_FIELDS.includes(field as ApplyField)))
  if (picked.size === 0) return { status: 'error', message: 'Tick at least one part to apply.' }

  const kit = draft.kit
  const patch: Row = {}
  if (picked.has('colors') && kit.colors.length) patch.colors = kit.colors
  if (picked.has('fonts')) {
    patch.heading_font = kit.headingFont
    patch.body_font = kit.bodyFont
  }
  if (picked.has('caption') && kit.captionStyle) patch.caption_style = kit.captionStyle
  if (picked.has('voice')) {
    patch.voice_tone = kit.voiceTone
    patch.voice_samples = kit.voiceSamples
  }
  if (picked.has('always')) patch.words_always = kit.wordsAlways
  if (picked.has('tagline')) patch.tagline = kit.tagline
  if (picked.has('cta')) patch.cta = kit.cta
  if (picked.has('intro')) {
    patch.intro_text = kit.introText
    patch.outro_text = kit.outroText
  }

  if (picked.has('never') && draft.neverWords.length) {
    const profile = await readClientProfile()
    const avoid = [...new Set([...profile.avoid, ...draft.neverWords])].slice(0, 10)
    const { error } = await createAgentServiceClient().from('client_profiles').upsert({ workspace_id: workspace.id, avoid }, { onConflict: 'workspace_id' })
    if (error) {
      console.error('[brand-kit] never-words save failed', error.message)
      return FAILED
    }
    revalidatePath('/app/trends')
  }

  if (Object.keys(patch).length > 0 && !(await saveRow(workspace.id, patch))) return FAILED
  return done(`Applied ${picked.size} ${picked.size === 1 ? 'part' : 'parts'} to your kit.`)
}

export async function discardDraftAction(): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  return (await saveRow(workspace.id, { draft: null, draft_questions: [], draft_at: null })) ? done('Draft discarded.') : FAILED
}

export async function saveCaptionStyleAction(style: string): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  if (!CAPTION_STYLES.includes(style as CaptionStyle)) return FAILED
  return (await saveRow(workspace.id, { caption_style: style })) ? done('Caption style saved.') : FAILED
}

export async function saveColorsAction(_previous: BrandActionState, formData: FormData): Promise<BrandActionState> {
  const workspace = await getOwnedWorkspace()
  if (!workspace) return NOT_OWNER
  let raw: unknown = []
  try {
    raw = JSON.parse(String(formData.get('colors') ?? '[]'))
  } catch {
    return FAILED
  }
  const colors = parseColors(raw)
  return (await saveRow(workspace.id, { colors })) ? done('Colours saved.') : FAILED
}
