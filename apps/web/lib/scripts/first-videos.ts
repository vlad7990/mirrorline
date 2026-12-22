/**
 * "Your first 3 videos" — the script and hook agent (V2).
 *
 * The Niche Scan ends in research, and research is not a thing anybody can
 * shoot. This turns the top formats plus the client's own profile into three
 * concrete ideas: a hook line, four beats, and the footage to film. It is the
 * first visible output of `BACKEND_PHASE §V2`, and it runs inside the scan
 * job, immediately after the report is written.
 *
 * ## Why it is part of the scan rather than its own job
 *
 * It needs the report and nothing else, it costs one short call with no
 * searches, and the client asked one question — "what should I make?" A second
 * queued job would mean a second button, a second progress state, and a report
 * that is complete for ten minutes before it is useful. When scripts become
 * things we schedule and publish, they earn a job of their own; three ideas at
 * the end of a document do not.
 *
 * ## The two rules, and where they live
 *
 * `§V2`'s "Done when" is a script that shares the recipe's beat structure and
 * **no sentence** with the source, carrying **at least one real business
 * fact**. The model is told both. The *gate* is `screenIdeas` in
 * `video-idea.ts`, because a prompt is a request and a check is a rule — and
 * `§V3` forbids warn-and-continue: an idea failing either test never reaches
 * the report, and the reason is logged.
 *
 * ## No profile, no videos
 *
 * With an empty profile every draft would fail the fact check, so the agent is
 * not called at all. A run that spends money to produce nothing is worse than
 * one that explains itself; the screen asks for the profile instead.
 */

import 'server-only'

import type Anthropic from '@anthropic-ai/sdk'

import { APIConnectionError, APIError, RateLimitError } from '../agents/anthropic-client'
import { checkAgentSpend, recordRun } from '../agents/ledger'
import { NO_USAGE, type EnvLike, type Usage } from '../copilot/spend'
import type { FormatFinding, ReportSource, TrendExample } from '../niche-scan/report'
import type { ComparisonCorpus } from '../originality/gate'
import { profileBrief, profileFacts, type ClientProfile } from '../workspace/client-profile'

import {
  groundEvidence,
  groundFactRefs,
  restrictionsFor,
  type HeldSource,
} from './brief-grounding'
import { chooseIdeas, formatsShownBy, matchEvidence, withPostsFirst, type FormatPost } from './format-evidence'
import {
  outcomeLines,
  parseVideoIdeas,
  screenIdeas,
  type RejectedIdea,
  type VideoIdea,
} from './video-idea'

/** `18 §0`: the studio tier. The scan's model, a fraction of the work. */
export const SCRIPT_MODEL = 'claude-sonnet-5'

/** Three ideas with four beats each is a short answer; this is room to think. */
export const SCRIPT_MAX_TOKENS = 6_000

export const SCRIPT_EFFORT = 'medium' as const

/**
 * Its own ceiling, well under the scan's $2.
 *
 * One call, no searches, a short structured answer. A projection higher than
 * this means something is wrong with the request rather than with the cap —
 * which is exactly when a run should be refused rather than made.
 */
export const SCRIPT_MAX_REQUEST_USD = 0.5

/**
 * This call's share of the job's wall clock.
 *
 * It had **no timeout at all**, which made it a second unbounded leg inside
 * the same 900-second lease the scan had already spent 829 seconds of. One
 * call, no searches, 6k of output: two minutes is generous, and the point is
 * that the number exists and is added up in `budget.test.ts`.
 *
 * Unlike the scan's budget this one can be a plain request timeout, because
 * the call is **not** streaming — the SDK's timeout bounds a whole
 * non-streaming request, which is exactly what it does not do for a stream
 * (see `SCAN_REQUEST_TIMEOUT_MS`).
 */
export const SCRIPT_TIME_BUDGET_MS = 2 * 60 * 1000


/**
 * How many of the client's own posts the gate compares against (V3, D126).
 *
 * **90, and the spec disagreed with itself.** `04 §Originality Gate` and
 * `BACKEND_PHASE §V3` both say the client's "own last 90 posts"; `12 §5` says
 * "the client's last 60 posts". `04` wins — CLAUDE.md keeps specs 01–08
 * authoritative on "the agents' mechanics", and the plan agrees with it — so
 * 90 it is, and the three places on the marketing site that said 60 are
 * corrected in this change.
 *
 * It is a label rather than a limit today, because the corpus is empty: see
 * `comparisonCorpora`. It is a named constant so that the day the posts exist,
 * the number the gate uses and the number the client is shown cannot drift
 * apart.
 */
const OWN_POSTS_COMPARED = 90

/** More than three are asked for, because the gate rejects some. */
const IDEAS_REQUESTED = 4

/** One format per idea asked for, so a refusal still leaves three distinct formats. */
const FORMATS_USED = IDEAS_REQUESTED

const IDEAS_KEPT = 3

/**
 * The four §7.1 components the agent writes, and the three it never sees.
 *
 * Master §7.1 wants eleven components on a ready-to-film brief.
 * `brief-fields.ts` gave all seven of the missing ones a field; this schema is
 * where **four** of them start being asked for:
 *
 * - `objective` — what the video is for, and who it is for.
 * - `evidence` — which of the observations below supports *this* format.
 * - `creativeDirection` — length, pacing, captions, tone.
 * - `clientFacts` — which approved profile facts the claims rest on, plus the
 *   CTA.
 *
 * The other three are **deliberately absent from this schema**. `restrictions`
 * is derived from the profile below — a model asked to restate a constraint it
 * is simultaneously being constrained by will paraphrase it, and a paraphrased
 * avoid-list is weaker than the client's own. `validation` is our verdicts; a
 * brief does not grade itself. `handoff` is an identity that references the
 * report row, which does not exist until after this runs, so it is minted at
 * delivery time instead (D161).
 *
 * `evidence` is the one field here that can manufacture a lie, and nothing in
 * this schema prevents it: a model will produce a plausible URL on request.
 * `groundEvidence` is what refuses it, after the fact, against the sources we
 * actually hold. The schema does not ask for `classification` at all, for the
 * same reason — we read the class off our own record of the matched source.
 */
export const IDEA_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'title',
          'formatName',
          'hook',
          'beats',
          'footage',
          'fact',
          'objective',
          'evidence',
          'creativeDirection',
          'clientFacts',
        ],
        properties: {
          title: { type: 'string' },
          formatName: { type: 'string' },
          hook: { type: 'string' },
          beats: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['label', 'text'],
              properties: { label: { type: 'string' }, text: { type: 'string' } },
            },
          },
          footage: { type: 'array', items: { type: 'string' } },
          fact: { type: 'string' },
          objective: {
            type: 'object',
            additionalProperties: false,
            required: ['goal', 'audience'],
            properties: { goal: { type: 'string' }, audience: { type: 'string' } },
          },
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['sourceRef', 'relevance'],
              properties: {
                sourceRef: { type: 'string' },
                relevance: { type: 'string' },
                limitations: { type: 'string' },
              },
            },
          },
          creativeDirection: {
            type: 'object',
            additionalProperties: false,
            required: ['targetSeconds', 'pacing', 'captionStyle', 'brandTone'],
            properties: {
              targetSeconds: { type: 'integer' },
              pacing: { type: 'string' },
              captionStyle: { type: 'string' },
              brandTone: { type: 'string' },
              bRoll: { type: 'string' },
            },
          },
          clientFacts: {
            type: 'object',
            additionalProperties: false,
            required: ['factRefs', 'cta'],
            properties: {
              factRefs: { type: 'array', items: { type: 'string' } },
              cta: { type: 'string' },
            },
          },
        },
      },
    },
  },
} as const

export const SCRIPT_SYSTEM = `You write short vertical video ideas for ONE specific business, from research somebody else did.

You are given formats that are working in the niche, and a profile of the client. You return ideas the client could film this week.

Hard rules. These are not style preferences:
1. Use the format's BEAT STRUCTURE and nothing else from it. Never reuse a sentence, a caption or a phrase from the research — not from the example descriptions and not from the beats. If a line you wrote also appears in the research, rewrite it.
2. Every idea must carry at least one REAL fact from the client profile — their area, their method, a service they sell, or its price — and that fact goes in the "fact" field, in the words the profile uses. Never invent a fact. Never write a number about the client that is not in the profile.
3. Never suggest anything the client's "never recommend" list rules out, and never suggest a technique that contradicts their stated method. If a format only works with a method they do not use, build it a different way or skip it.
4. Four beats, labelled Hook, Setup, Payoff and Call to action, in that order.
5. The footage list is what the client has to point a camera at. Plain instructions, in their world, not film-school jargon.
6. Write in their voice: a person who works this way, talking to the people they serve. No hype, no guarantees, no "secrets nobody tells you". Never state an absolute as fact in the title, hook or beats — no "always", "every time", "100%" or "guaranteed" about a diagnosis, a repair, a result or an outcome. Say "often", "usually" or "most of the time" instead; an idea with an absolute claim is refused.
7. "objective" says what this one video is for, in business terms, and who it is addressed to. Not "get views" — what it should make a viewer do, and which viewer.
8. "evidence" is where each idea shows its working. Every entry's "sourceRef" MUST be copied exactly from the EXAMPLES or SOURCES given to you below. Never write a URL that is not in those lists, never guess one, and never reconstruct one from memory — a reference we cannot match to a source we hold is discarded, and an idea with none left is withheld from the report. Cite the EXAMPLES listed under the format the idea is built on, before any of the SOURCES: a post listed under another format does not show this one, and citing it is refused. Copy the format's name into "formatName" exactly as given. "relevance" argues why that specific source supports this format for THIS client. "limitations" says what it does not establish; one honest line, or leave it out. If no source given to you supports an idea, return an empty list rather than filling it.
9. "creativeDirection" is how it is cut: "targetSeconds" a whole number of seconds; "pacing", "captionStyle" and "brandTone" one short line each. "bRoll" only if an illustrative shot genuinely helps — leave it out otherwise, and never suggest footage the client does not own.
10. "clientFacts" lists in "factRefs" the profile facts the idea's claims rest on, each in the words the profile uses, and gives the approved "cta". A claim with no fact behind it is the thing that gets an idea refused, so put the facts there rather than hoping.`

export interface FirstVideosRequest {
  readonly workspaceId: string
  readonly niche: string
  readonly profile: ClientProfile
  readonly formats: readonly FormatFinding[]
  readonly examples: readonly TrendExample[]
  /** The real posts a brief may cite, with the formats each one shows. */
  readonly posts: readonly FormatPost[]
  /**
   * The published guidance the scan consulted, if any.
   *
   * Optional and defaulting to empty, because it is only citable context: a
   * guide can never make a brief qualify (`evidence-guidance-only`), so a
   * caller that omits it loses nothing the gate would have rewarded. It is
   * here so the report can show the guidance a brief leaned on, and so the
   * agent has somewhere legitimate to point when the niche is thin.
   */
  readonly sources?: readonly ReportSource[]
  /**
   * What the client said about earlier ideas, as one prompt block (D190), or
   * null. Optional: with none the prompt is exactly what it was before.
   */
  readonly feedback?: string | null
  readonly client: Anthropic
  readonly supabase: Parameters<typeof recordRun>[0]
  readonly env: EnvLike
  readonly now: Date
}

export interface FirstVideosOutcome {
  readonly ideas: readonly VideoIdea[]
  /** Why there are fewer than three, in words, for the log and the report. */
  readonly note: string | null
  /**
   * The ideas screening refused, with the verdict each one got (D129).
   *
   * Returned rather than only logged, because `writeDrafts` stores them: until
   * now a refused idea existed as a `console.warn` and a number in `note`, and
   * V3 wants the block itself visible in the studio with its number and its
   * limit. A gate whose failures only reach a log is a gate the client is asked
   * to take on trust.
   */
  readonly refused: readonly RejectedIdea[]
}

const NOTHING: FirstVideosOutcome = { ideas: [], note: null, refused: [] }

function usageFrom(usage: Anthropic.Usage | null | undefined): Usage {
  if (!usage) return NO_USAGE
  return {
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
  }
}

function jsonFrom(content: readonly Anthropic.ContentBlock[]): unknown {
  for (const block of content) {
    if (block.type !== 'text') continue
    try {
      return JSON.parse(block.text)
    } catch {
      // Not this block.
    }
  }
  return null
}

/** `18 §7`: typed classes, most specific first, never a match on message text. */
function describe(error: unknown): string {
  if (error instanceof RateLimitError) return 'the model is busy'
  if (error instanceof APIConnectionError) return 'the model could not be reached'
  if (error instanceof APIError) return `api error ${error.status}`
  return 'unexpected failure'
}

/**
 * Everything we hold from the sources, as the text the gate compares against.
 *
 * The example descriptions and the format beats — which is all we have, since
 * we never store anybody's script. That is the point rather than a limitation:
 * the gate can only check what we kept, and what we kept is deliberately a
 * description rather than a copy (D115, non-negotiable 1).
 */
function sourceTexts(
  formats: readonly FormatFinding[],
  examples: readonly TrendExample[],
): readonly string[] {
  return [
    ...formats.flatMap((format) => [format.whyItWorks, ...format.beats]),
    ...examples.flatMap((example) => [example.whyItWorks, example.hookType]),
  ]
}

/**
 * The two things `04 §Originality Gate` says a draft is compared against, and
 * an honest account of which of them we can actually do (V3, D126).
 *
 * > "The draft is compared against the beat structure of the source format and
 * > against the client's own last 90 posts. The second comparison matters as
 * > much as the first: a client repeating themselves is a client whose reach
 * > falls, and the platforms treat it the same way."
 *
 * The first is real: the research we kept. **The second is empty, and the
 * verdict says so out loud rather than leaving it out.** There is no table, no
 * column and no ingestion holding the client's own posts — `metric_snapshots`
 * stores numbers and has no text column at all, and nothing writes to it yet
 * (B6).  So the corpus is declared, found empty, and reported in the verdict's
 * `notComparedAgainst`, which the studio prints.
 *
 * That is deliberately uncomfortable. The alternative — quietly passing one
 * corpus while the screen says "compared against your own last 90 posts" — is
 * a claim about a check we did not run, which is what non-negotiable 7 is for.
 * It becomes real when B6 ingests captions, and this function is the only
 * place that then changes.
 */
function comparisonCorpora(
  formats: readonly FormatFinding[],
  examples: readonly TrendExample[],
): readonly ComparisonCorpus[] {
  return [
    {
      label: 'the research in your niche report',
      texts: sourceTexts(formats, examples),
    },
    {
      label: `your own last ${OWN_POSTS_COMPARED} posts`,
      texts: [],
    },
  ]
}

/**
 * Build the prompt, including **the sources the model is allowed to cite**.
 *
 * The example and source lists are new, and they are not decoration. Rule 8
 * tells the agent to copy `sourceRef` exactly from the lists below — and
 * before this existed the lists were not in the prompt at all, so the agent
 * had two options: return no evidence, or invent a plausible URL. Asking for a
 * citation without supplying the citable set is how a fabricated reference
 * gets written in good faith.
 *
 * The URLs are grouped under headings the rule names verbatim (`EXAMPLES`,
 * `SOURCES`), so the instruction and the data use the same words.
 */
export function userPrompt(
  niche: string,
  profile: ClientProfile,
  formats: readonly FormatFinding[],
  posts: readonly FormatPost[],
  sources: readonly ReportSource[],
  feedback: string | null = null,
): string {
  const recipes = formats
    .map(
      (format, index) =>
        `${index + 1}. ${format.name} — ${format.whyItWorks}\n   Beats: ${format.beats.join(' → ')}`,
    )
    .join('\n')

  // Only the fields that help an argument about relevance. No view counts: a
  // brief's evidence has to say why a pattern suits this client, and a number
  // invites "it got 41,000 views" as the whole relevance line.
  const line = (post: FormatPost) => `- ${post.url}\n  ${post.detail ?? 'link only, no description recorded'}`
  const formatNames = formats.map((format) => format.name)
  const groups = formats.map((format) => {
    const shown = posts.filter((post) => formatsShownBy(post, [format.name]).length > 0)
    return `Format "${format.name}":\n${shown.length > 0 ? shown.map(line).join('\n') : '  no post was found for this one'}`
  })
  const untied = posts.filter((post) => formatsShownBy(post, formatNames).length === 0)
  if (untied.length > 0) groups.push(`Not tied to a format above:\n${untied.map(line).join('\n')}`)

  const cited = new Set(posts.map((post) => post.url))
  const sourceLines = sources
    .filter((source) => source.kind === 'guide' && !cited.has(source.url))
    .map((source) => `- ${source.url}\n  ${source.title}`)
    .join('\n')

  const evidenceBlock = [
    posts.length > 0
      ? `EXAMPLES — posts actually observed in this niche, under the format each one shows. These are the only post observations you may cite:\n${groups.join('\n')}`
      : 'EXAMPLES: none were found for this niche. Return an empty "evidence" list rather than citing anything.',
    sourceLines.length > 0
      ? `SOURCES — published guidance consulted. Citable, but it is an opinion rather than proof a format is working:\n${sourceLines}`
      : null,
  ]
    .filter((block): block is string => block !== null)
    .join('\n\n')

  return `The niche: ${niche}

The client:
${profileBrief(profile)}

Formats working in this niche right now:
${recipes}

${evidenceBlock}
${feedback ? `\n${feedback}\n` : ''}
Write ${IDEAS_REQUESTED} video ideas this client could film this week, each built on one of those formats. Use a different format for each idea where you can.`
}

/**
 * Write the ideas, screen them, and record what it cost.
 *
 * Returns `NOTHING` rather than throwing on every failure path: the report has
 * already been written by the time this runs, and a scan that produced real
 * research must not be reported as failed because its last section could not
 * be written. The reason is logged, and `note` says so on the screen.
 */
export async function writeFirstVideos(request: FirstVideosRequest): Promise<FirstVideosOutcome> {
  const { workspaceId, niche, profile, formats, examples, posts, client, supabase, env, now } = request
  const feedback = request.feedback ?? null
  const sources = request.sources ?? []

  const facts = profileFacts(profile, niche)
  if (facts.length === 0) {
    // No call at all. Every draft would fail the fact check, and spending
    // money to produce nothing is worse than saying why there is nothing.
    return {
      ideas: [],
      note: 'Add your business details above and the next scan will end with three videos to film.',
      refused: [],
    }
  }

  const usable = withPostsFirst(
    formats.filter((format) => format.beats.length > 0),
    posts,
  ).slice(0, FORMATS_USED)
  const formatNames = usable.map((format) => format.name)
  if (usable.length === 0) return NOTHING

  const firstTurn: Anthropic.MessageParam = {
    role: 'user',
    content: userPrompt(niche, profile, usable, posts, sources, feedback),
  }

  let promptTokens: number
  try {
    const counted = await client.messages.countTokens({
      model: SCRIPT_MODEL,
      system: SCRIPT_SYSTEM,
      messages: [firstTurn],
    })
    promptTokens = counted.input_tokens
  } catch (error) {
    console.error('[first-videos] could not count tokens:', describe(error))
    return NOTHING
  }

  const decision = await checkAgentSpend(
    supabase,
    workspaceId,
    SCRIPT_MODEL,
    promptTokens,
    SCRIPT_MAX_TOKENS,
    now,
    env,
    { maxSearches: 0, maxRequestUsd: SCRIPT_MAX_REQUEST_USD },
  )

  if (!decision.allowed) {
    await recordRun(supabase, {
      workspaceId,
      agent: 'remake_producer',
      model: SCRIPT_MODEL,
      status: 'refused',
      usage: NO_USAGE,
      searches: 0,
      reason: decision.reason,
    })
    return { ideas: [], note: decision.message, refused: [] }
  }

  let response: Anthropic.Message
  try {
    response = await client.messages.create({
      model: SCRIPT_MODEL,
      max_tokens: SCRIPT_MAX_TOKENS,
      output_config: {
        effort: SCRIPT_EFFORT,
        format: { type: 'json_schema', schema: IDEA_SCHEMA },
      },
      system: [{ type: 'text', text: SCRIPT_SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [firstTurn],
    },
    // The lease's other half. Without this the SDK scales its own timeout *up*
    // with `max_tokens`, so a wedged request could sit open past the job's
    // lease and let a second worker claim the same job.
    { timeout: SCRIPT_TIME_BUDGET_MS })
  } catch (error) {
    console.error('[first-videos] the call failed:', describe(error))
    await recordRun(supabase, {
      workspaceId,
      agent: 'remake_producer',
      model: SCRIPT_MODEL,
      status: 'failed',
      usage: NO_USAGE,
      searches: 0,
      reason: 'the model call failed',
    })
    return NOTHING
  }

  const usage = usageFrom(response.usage)

  const parsed = jsonFrom(response.content)
  const drafted = parseVideoIdeas(
    typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).ideas : null,
  )

  const screened = screenIdeas({
    ideas: drafted,
    corpora: comparisonCorpora(usable, examples),
    facts,
  })

  /*
   * Ground what the model claimed, and derive what it was never asked (D161).
   *
   * This runs after screening rather than before, so an idea the originality
   * or fact gate already refused is not grounded for nothing — and before the
   * three are chosen, because the choice is made on what survives grounding.
   *
   * **The evidence step is RD-10's enforcement point in the production path.**
   * Rule 8 tells the agent to copy `sourceRef` from the lists in the prompt,
   * and the prompt now contains them — but an instruction is a request, and
   * this is the check. A reference we cannot match to a source we hold is
   * dropped, never flagged: a flagged citation still renders as a citation,
   * and the flag is one attribute a PDF template can lose.
   *
   * `validation` and `handoff` are deliberately left null here. The handoff is
   * an identity that references the report row, which `writeReport` has not
   * created yet, and `validation` includes a completeness verdict that depends
   * on the handoff. Both are minted at delivery time, where the report id
   * exists.
   */
  const held: readonly HeldSource[] = [
    // A post reaches here through `posts` or not at all: that list is the one
    // checked for being a post and for coming from our own searches.
    ...sources.filter((source) => source.kind === 'guide').map((source) => ({ url: source.url, kind: source.kind })),
    ...posts.map((post) => ({ url: post.url, kind: 'post' as const })),
  ]

  const restrictions = restrictionsFor(profile)
  const groundingLines: string[] = []

  const grounded = screened.kept.map((idea) => {
    const evidence = idea.evidence === null ? null : groundEvidence(idea.evidence, held)
    const matched = matchEvidence(evidence?.kept ?? [], idea.formatName, posts, formatNames)
    for (const ref of matched.mismatched) {
      groundingLines.push(`"${idea.title}" cited a post that shows another format: ${ref.sourceRef}`)
    }
    const clientFacts =
      idea.clientFacts === null ? null : groundFactRefs(idea.clientFacts, facts)

    if (evidence !== null && evidence.dropped.length > 0) {
      // Named, not counted. An unmatched reference is the single most
      // important thing to be able to read back out of a run log, because it
      // is the shape a fabricated citation arrives in.
      for (const ref of evidence.dropped) {
        groundingLines.push(`"${idea.title}" cited a source we do not hold: ${ref.sourceRef}`)
      }
    }

    if (clientFacts !== null && clientFacts.dropped.length > 0) {
      for (const ref of clientFacts.dropped) {
        groundingLines.push(`"${idea.title}" cited a fact not in the profile: ${ref}`)
      }
    }

    return {
      ...idea,
      evidence: evidence === null ? null : matched.kept,
      clientFacts: clientFacts === null ? null : clientFacts.clientFacts,
      restrictions,
    }
  })

  const kept = chooseIdeas(grounded, IDEAS_KEPT)

  const withPosts = formatNames.filter((name) => posts.some((post) => formatsShownBy(post, [name]).length > 0))
  console.info(
    `[first-videos] posts offered ${posts.length} · formats with a post ${withPosts.length} of ${formatNames.length}`,
  )

  // Every idea's fate, not just a count of the refusals (D131). Logged, never
  // silent: a gate whose refusals are invisible is the predecessor project's
  // gate (§V3), and a log that says "3 refused" without saying which three is
  // only one step better than silence.
  for (const line of outcomeLines(drafted, screened, kept)) {
    console.warn(`[first-videos] ${line}`)
  }

  for (const line of groundingLines) {
    console.warn(`[first-videos] ${line}`)
  }

  await recordRun(supabase, {
    workspaceId,
    agent: 'remake_producer',
    model: SCRIPT_MODEL,
    status: kept.length > 0 ? 'ok' : 'failed',
    usage,
    searches: 0,
    reason:
      kept.length > 0
        ? screened.rejected.length > 0
          ? `${screened.rejected.length} idea(s) refused by the originality and fact checks`
          : null
        : 'every idea was refused by the originality and fact checks',
  })

  return {
    ideas: kept,
    note:
      kept.length === 0
        ? 'The script agent wrote nothing that passed the originality and fact checks, so nothing was kept.'
        : null,
    // Every refusal, not just the ones that fitted in the note. `writeDrafts`
    // turns these into rows the studio can show the gate's numbers on.
    refused: screened.rejected,
  }
}
