/**
 * One derivation of every agent's state (D217), from the Agent Page spec of
 * 21 December 2026: header, cards and flow map all read this, so they can
 * never disagree.
 *
 * States, exactly one per agent, in priority order:
 *   attention > waiting > working > paused > scheduled > idle
 * plus one the spec does not name and the product needs: **not running** —
 * an agent that is switched off or not built yet. Calling those "idle" would
 * say they exist and are resting; they do not run at all.
 *
 * Reconciled against the live repo (the spec's first step): there is no
 * Video Manifest and no `awaiting_approval` artifact yet — what waits on the
 * client today is ideas in Review, so that is Compliance's "waiting". There
 * are no scheduled routines and no self-pause, so `scheduled` and `paused`
 * are derivable but never produced until those exist.
 */

import type { AgentKey, RunRow } from './roster'

export type BoardState = 'attention' | 'waiting' | 'working' | 'paused' | 'scheduled' | 'idle' | 'not-running'

export const BOARD_PRIORITY: readonly BoardState[] = [
  'attention',
  'waiting',
  'working',
  'paused',
  'scheduled',
  'idle',
  'not-running',
]

export const BOARD_LABEL: Record<BoardState, string> = {
  attention: 'Needs attention',
  waiting: 'Waiting on you',
  working: 'Working',
  paused: 'Paused',
  scheduled: 'Scheduled',
  idle: 'Idle',
  'not-running': 'Not running yet',
}

export interface JobSignal {
  readonly kind: 'niche-scan' | 'render-cuts'
  readonly status: 'queued' | 'running' | 'complete' | 'failed'
  readonly createdAt: string
  /** What it is working on, in the client's words (the niche), or null. */
  readonly subject: string | null
  /** Real steps done and total, or null when there is no honest signal. */
  readonly steps: { readonly done: number; readonly total: number } | null
}

export interface WaitingItem {
  readonly id: string
  readonly title: string
}

export interface BoardInputs {
  /** Agents that run today; everything else is "not running". */
  readonly running: ReadonlySet<AgentKey>
  readonly jobs: readonly JobSignal[]
  /** Ideas that passed every check, waiting for the client, oldest first. */
  readonly waiting: readonly WaitingItem[]
  /** This month's run log, any order. */
  readonly runs: readonly RunRow[]
}

export interface AgentBoard {
  readonly key: AgentKey
  readonly state: BoardState
  /** One plain-language, present-tense line for a business owner. */
  readonly activity: string
  /** Real progress, or null — never an invented percentage. */
  readonly steps: { readonly done: number; readonly total: number } | null
  /** True when working with no honest progress signal: an indeterminate bar. */
  readonly indeterminate: boolean
  /** When the last thing happened, for "2 min ago"; null if never. */
  readonly lastAt: string | null
  /** The newest five lines of its history. */
  readonly history: readonly { readonly at: string; readonly text: string }[]
}

const JOB_AGENT: Record<JobSignal['kind'], AgentKey> = {
  'niche-scan': 'trend_scout',
  'render-cuts': 'multiplier',
}

/** Run-log names per agent (Milo's runs belong to the Client Concierge line). */
const RUN_AGENT: Record<string, AgentKey> = {
  trend_scout: 'trend_scout',
  remake_producer: 'remake_producer',
  compliance: 'compliance',
  copilot: 'client_concierge',
}

const DONE_LINE: Partial<Record<AgentKey, string>> = {
  trend_scout: 'Researched your niche',
  remake_producer: 'Wrote video ideas for you',
  compliance: 'Checked an idea before it reached you',
  client_concierge: 'Milo answered a question',
}

/**
 * A run as a business owner reads it. Never the raw `reason`, which can carry
 * a model name or a dollar projection: only the outcome, in words.
 */
export function runLine(row: RunRow): string {
  const agent = RUN_AGENT[row.agent]
  if (row.status === 'refused') {
    return /cap/i.test(row.reason ?? '') ? 'Held back: the monthly cap was reached' : 'Held back before it started'
  }
  if (row.status === 'failed') return 'Stopped before finishing'
  const base = (agent && DONE_LINE[agent]) ?? 'Finished a piece of work'
  return row.searches > 0 && agent === 'trend_scout' ? `${base} · ${row.searches} searches` : base
}

export function deriveBoard(key: AgentKey, inputs: BoardInputs): AgentBoard {
  const mine = inputs.runs
    .filter((row) => RUN_AGENT[row.agent] === key)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const history = mine.slice(0, 5).map((row) => ({ at: row.created_at, text: runLine(row) }))
  const last = mine[0] ?? null
  const lastAt = last?.created_at ?? null

  const runs = inputs.running.has(key) || mine.length > 0
  if (!runs) {
    return { key, state: 'not-running', activity: 'Not running yet', steps: null, indeterminate: false, lastAt, history }
  }

  const job = inputs.jobs
    .filter((signal) => JOB_AGENT[signal.kind] === key)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

  // attention: the agent's latest piece of work failed.
  const latestFailed = (job && job.status === 'failed') || (!job && last?.status === 'failed')
  if (latestFailed) {
    return {
      key,
      state: 'attention',
      activity: job?.subject ? `The last run, for “${job.subject}”, did not finish` : 'The last run did not finish',
      steps: null,
      indeterminate: false,
      lastAt,
      history,
    }
  }

  // waiting: only Compliance, when what it passed is waiting on the client.
  if (key === 'compliance' && inputs.waiting.length > 0) {
    const count = inputs.waiting.length
    return {
      key,
      state: 'waiting',
      activity: `${count} ${count === 1 ? 'idea passed' : 'ideas passed'} every check and ${count === 1 ? 'is' : 'are'} waiting for you`,
      steps: null,
      indeterminate: false,
      lastAt,
      history,
    }
  }

  if (job && (job.status === 'running' || job.status === 'queued')) {
    return {
      key,
      state: 'working',
      activity: job.subject ? `Researching “${job.subject}” now` : 'Working on your content',
      steps: job.steps,
      indeterminate: job.steps === null,
      lastAt,
      history,
    }
  }

  if (!runs) {
    return { key, state: 'not-running', activity: 'Not running yet', steps: null, indeterminate: false, lastAt, history }
  }

  return {
    key,
    state: 'idle',
    activity: last ? `Last: ${runLine(last)}` : 'Has not run yet',
    steps: null,
    indeterminate: false,
    lastAt,
    history,
  }
}

export interface HeaderSummary {
  readonly line: string
  readonly counts: Readonly<Record<BoardState, number>>
}

/** The header's one line, counted from the same derivation as the cards. */
export function headerSummary(boards: readonly AgentBoard[]): HeaderSummary {
  const counts = Object.fromEntries(BOARD_PRIORITY.map((state) => [state, 0])) as Record<BoardState, number>
  for (const board of boards) counts[board.state] += 1
  const parts = [`${boards.length} agents`]
  if (counts.attention > 0) parts.push(`${counts.attention} need attention`)
  if (counts.working > 0) parts.push(`${counts.working} working`)
  if (counts.waiting > 0) parts.push(`${counts.waiting} waiting on you`)
  if (counts.idle > 0) parts.push(`${counts.idle} idle`)
  if (counts['not-running'] > 0) parts.push(`${counts['not-running']} not running yet`)
  return { line: parts.join(' · '), counts }
}

/** Words the page must never print (spec §12): internal vocabulary. */
export const FORBIDDEN_WORDS = [/\bmanifest\b/i, /\bworker\b/i, /\bclaude-/i, /\bsonnet\b/i, /\bopus\b/i, /\bhaiku\b/i, /[0-9a-f]{8}-[0-9a-f]{4}-/i]
