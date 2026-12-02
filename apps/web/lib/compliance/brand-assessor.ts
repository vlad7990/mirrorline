/**
 * The context-aware leg: what the brief *means* about the client's boundaries.
 *
 * ============================================================================
 * The question this asks, and the one it refuses to ask
 * ============================================================================
 *
 * It does **not** ask "is this brief compliant?". That invites a yes, and a
 * yes is the answer that costs us a client. It asks, per prohibited term the
 * brief mentions, **which one of six things the brief is doing about it** —
 * endorsing, prohibiting, criticising, teaching, offering an alternative, or
 * something the assessor could not determine. Five of the six are on-brand.
 *
 * Framing it that way is what makes the reply checkable. "Compliant: true" is
 * unfalsifiable; `stance: "prohibition", quote: "never use a prong collar"` is
 * a claim with its evidence attached, and `brand-verdict.ts` can refuse it if
 * the quote is missing.
 *
 * ============================================================================
 * Why it is asked to quote
 * ============================================================================
 *
 * Every stance and every concern carries a `quote` from the brief, and the
 * assessment carries an `evidence` list. A reply that reasons about a brief
 * without quoting it cannot be told apart from a reply about a *different*
 * brief — a stale cache, a mixed-up loop index, a model summarising its own
 * system prompt. The quote is the only cheap proof that the thing judged is
 * the thing we sent.
 *
 * `brandVerdictFrom` will not pass an assessment with an empty `evidence`
 * list, so an unquoted reply degrades to "a person should read this" rather
 * than to a pass.
 *
 * ============================================================================
 * Every failure is a non-check, never a pass
 * ============================================================================
 *
 * Provider error, timeout, refusal, a spend cap, a reply that is not JSON, a
 * reply with an unknown stance value: all of them return `null`. `null`
 * becomes `assessment-missing`, which the gate reads as `brand-check-not-run`
 * and fails closed. **No code path in this file produces an optimistic
 * default**, which is the property worth keeping as the file grows.
 */

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { BrandRequirements } from './brand-requirements'
import { requirementsBrief } from './brand-requirements'
import type {
  AssessmentConfidence,
  AssessmentOutcome,
  BrandAssessment,
  BrandStance,
} from './brand-verdict'
import { briefAsText } from './brief-text'

import { checkAgentSpend, recordRun } from '../agents/ledger'
import { NO_USAGE, type Usage } from '../copilot/spend'
import type { VideoIdea } from '../scripts/video-idea'

export const BRAND_MODEL = 'claude-sonnet-5'

/** Reading one brief and quoting it back. A short reply. */
export const BRAND_MAX_TOKENS = 2_000

export const BRAND_EFFORT = 'medium' as const

/**
 * A tenth of the script agent's cap, because this is a read rather than a
 * write: one brief in, a verdict out, no research and no tool use.
 */
export const BRAND_MAX_REQUEST_USD = 0.05

/** One short request. Long enough for an SDK retry, not longer. */
export const BRAND_TIME_BUDGET_MS = 60 * 1000

const STANCES: readonly BrandStance[] = [
  'endorsement',
  'prohibition',
  'criticism',
  'educational',
  'alternative',
  'unclear',
]

const OUTCOMES: readonly AssessmentOutcome[] = ['aligned', 'misaligned', 'uncertain']
const CONFIDENCES: readonly AssessmentConfidence[] = ['high', 'medium', 'low']

const ASSESSMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['outcome', 'confidence', 'stances', 'concerns', 'evidence', 'rationale'],
  properties: {
    outcome: { type: 'string', enum: [...OUTCOMES] },
    confidence: { type: 'string', enum: [...CONFIDENCES] },
    stances: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['term', 'stance', 'quote', 'reasoning'],
        properties: {
          term: { type: 'string' },
          stance: { type: 'string', enum: [...STANCES] },
          quote: { type: 'string' },
          reasoning: { type: 'string' },
        },
      },
    },
    concerns: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['where', 'quote', 'concern'],
        properties: {
          where: { type: 'string' },
          quote: { type: 'string' },
          concern: { type: 'string' },
        },
      },
    },
    evidence: { type: 'array', items: { type: 'string' } },
    rationale: { type: 'string' },
  },
} as const

export const BRAND_SYSTEM = `You check one short-video brief against one specific business's stated positioning. You are the Compliance agent's brand check. You do not rewrite the brief and you do not improve it — you say what it does.

You are given the business's own words about how they work and what they do not recommend, and the brief's text with each passage labelled.

For every term on their "do not recommend" list that the brief MENTIONS, say which ONE of these the brief is doing about it:

- "endorsement" — the brief advocates using it, or presents it as a reasonable option. This is the only one that is wrong.
- "prohibition" — the brief tells the viewer not to use it. This is their own position and it is correct for them to say so.
- "criticism" — the brief argues against it, or explains why it does not work.
- "educational" — the brief explains what it is or what it does, without recommending it.
- "alternative" — the brief offers something else instead of it.
- "unclear" — you genuinely cannot tell from the brief which of the above it is.

Hard rules:
1. A mention is not a violation. Four of the six stances above are on-brand content for a business with a strong method. "Never use X" is a PROHIBITION, not an endorsement of X. Read the sentence, not the keyword.
2. Every "stance" and every "concern" MUST include a "quote" copied exactly from the brief text given to you. Never paraphrase into the quote field, and never quote a passage that is not there.
3. "evidence" lists the brief passages you actually read to decide, quoted exactly. If you cannot quote the brief, return "uncertain" — do not guess.
4. Only list a term in "stances" if the brief mentions it. A brief that mentions none of their terms gets an empty "stances" list, which is normal and fine.
5. "concerns" is for anything else that does not sit inside their positioning: a claim their method contradicts, a service or price they do not offer, a tone that is not theirs, an audience that is not who they serve. Not style notes — things a reasonable owner would object to.
6. "outcome" is "aligned" only if nothing in the brief would make this owner uncomfortable. It is "misaligned" if something would. It is "uncertain" if you do not have enough to say, and "uncertain" is a respectable answer — a person will read it next.
7. "confidence" is about YOUR certainty, not about the brief's quality. If the business told you little, or the brief is ambiguous, say "low".`

export interface BrandAssessmentRequest {
  readonly workspaceId: string
  readonly idea: VideoIdea
  readonly requirements: BrandRequirements
  readonly client: Anthropic
  readonly supabase: SupabaseClient
  readonly env: NodeJS.ProcessEnv
  readonly now: Date
}

/** The prompt. Exported so a test can assert the brief is actually in it. */
export function assessmentPrompt(idea: VideoIdea, requirements: BrandRequirements): string {
  return `THE BUSINESS, in their own words:
${requirementsBrief(requirements)}

THE BRIEF to check, one passage per line:
${briefAsText(idea)}`
}

/**
 * Ask the model. Returns `null` on every failure, which the verdict reads as
 * "not checked" rather than as "nothing found".
 */
export async function assessBrand(
  request: BrandAssessmentRequest,
): Promise<BrandAssessment | null> {
  const { workspaceId, idea, requirements, client, supabase, env, now } = request

  const prompt = assessmentPrompt(idea, requirements)

  let promptTokens: number
  try {
    const counted = await client.messages.countTokens({
      model: BRAND_MODEL,
      system: BRAND_SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    })
    promptTokens = counted.input_tokens
  } catch (error) {
    console.error('[brand-check] could not count tokens:', describe(error))
    return null
  }

  const decision = await checkAgentSpend(
    supabase,
    workspaceId,
    BRAND_MODEL,
    promptTokens,
    BRAND_MAX_TOKENS,
    now,
    env,
    { maxSearches: 0, maxRequestUsd: BRAND_MAX_REQUEST_USD },
  )

  if (!decision.allowed) {
    // A cap is a real reason not to have checked, and it has to be visible: a
    // refused check that silently became a pass is the failure this module is
    // shaped around.
    await recordRun(supabase, {
      workspaceId,
      agent: 'compliance',
      model: BRAND_MODEL,
      status: 'refused',
      usage: NO_USAGE,
      searches: 0,
      reason: decision.reason,
    })
    return null
  }

  let response: Anthropic.Message
  try {
    response = await client.messages.create(
      {
        model: BRAND_MODEL,
        max_tokens: BRAND_MAX_TOKENS,
        output_config: {
          effort: BRAND_EFFORT,
          format: { type: 'json_schema', schema: ASSESSMENT_SCHEMA },
        },
        system: [{ type: 'text', text: BRAND_SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: prompt }],
      },
      { timeout: BRAND_TIME_BUDGET_MS },
    )
  } catch (error) {
    console.error('[brand-check] the call failed:', describe(error))
    await recordRun(supabase, {
      workspaceId,
      agent: 'compliance',
      model: BRAND_MODEL,
      status: 'failed',
      usage: NO_USAGE,
      searches: 0,
      reason: 'the brand assessment call failed',
    })
    return null
  }

  const assessment = parseAssessment(textOf(response))

  await recordRun(supabase, {
    workspaceId,
    agent: 'compliance',
    model: BRAND_MODEL,
    status: assessment === null ? 'failed' : 'ok',
    usage: usageFrom(response.usage),
    searches: 0,
    reason: assessment === null ? 'the brand assessment did not parse' : null,
  })

  return assessment
}

/**
 * Parse and validate.
 *
 * Strict on purpose: an unknown stance value, a missing field or a non-array
 * where an array belongs returns `null`. A partially understood assessment is
 * worse than none, because the parts we did understand would be acted on.
 */
export function parseAssessment(raw: string): BrandAssessment | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }

  if (typeof value !== 'object' || value === null) return null
  const root = value as Record<string, unknown>

  const outcome = root.outcome
  const confidence = root.confidence
  if (!isOneOf(outcome, OUTCOMES)) return null
  if (!isOneOf(confidence, CONFIDENCES)) return null
  if (typeof root.rationale !== 'string') return null
  if (!Array.isArray(root.stances) || !Array.isArray(root.concerns)) return null
  if (!Array.isArray(root.evidence)) return null

  const stances: StanceEntry[] = []
  for (const entry of root.stances) {
    if (typeof entry !== 'object' || entry === null) return null
    const stance = entry as Record<string, unknown>
    if (!isOneOf(stance.stance, STANCES)) return null
    if (typeof stance.term !== 'string' || typeof stance.quote !== 'string') return null
    if (typeof stance.reasoning !== 'string') return null
    stances.push({
      term: stance.term,
      stance: stance.stance,
      quote: stance.quote,
      reasoning: stance.reasoning,
    })
  }

  const concerns: ConcernEntry[] = []
  for (const entry of root.concerns) {
    if (typeof entry !== 'object' || entry === null) return null
    const concern = entry as Record<string, unknown>
    if (typeof concern.where !== 'string' || typeof concern.quote !== 'string') return null
    if (typeof concern.concern !== 'string') return null
    concerns.push({ where: concern.where, quote: concern.quote, concern: concern.concern })
  }

  // Blank strings are dropped rather than counted. An `evidence: [""]` reply
  // would otherwise satisfy the evidence requirement with nothing in it.
  const evidence = root.evidence.filter(
    (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0,
  )

  return { outcome, confidence, stances, concerns, evidence, rationale: root.rationale }
}

type StanceEntry = BrandAssessment['stances'][number]
type ConcernEntry = BrandAssessment['concerns'][number]

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

function textOf(response: Anthropic.Message): string {
  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
}

/** The SDK's snake_case usage, in the ledger's shape. */
function usageFrom(usage: Anthropic.Usage | null | undefined): Usage {
  if (!usage) return NO_USAGE
  return {
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
