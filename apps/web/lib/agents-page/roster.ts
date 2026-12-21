/**
 * The seven agents as they really are today (D216).
 *
 * The Agents page drew `@mirrorline/mock`'s team for every account: "$43 of
 * $180 in caps" (there are no per-agent caps — one monthly cap per account),
 * "Draft ready: The 3-word reframe for Maya", agents shown "Working" that do
 * not exist yet, and On/Off switches that saved nothing and that no agent
 * read. This is the honest roster: what each agent does, what it never does
 * (its decision boundaries), what it needs from the client, and whether it
 * runs today.
 */

export type AgentKey =
  | 'trend_scout'
  | 'remake_producer'
  | 'multiplier'
  | 'compliance'
  | 'client_concierge'
  | 'publisher'
  | 'performance_analyst'

export type AgentState = 'live' | 'partly-live' | 'switched-off' | 'not-built'

export interface AgentSpec {
  readonly key: AgentKey
  readonly name: string
  readonly role: string
  readonly does: string
  readonly never: string
  readonly needs: string
  /** Where its work can be seen, or null. */
  readonly href: string | null
}

export const ROSTER: readonly AgentSpec[] = [
  {
    key: 'trend_scout',
    name: 'Trend Scout',
    role: 'Researches your niche',
    does: 'Searches the open web for the formats, hooks and posting patterns working in your niche, and writes the Niche Scan report.',
    never: 'Never downloads or keeps anyone’s video or audio — only the link and a description of the format.',
    needs: 'Your niche and business details.',
    href: '/app/trends',
  },
  {
    key: 'remake_producer',
    name: 'Remake Producer',
    role: 'Writes your video ideas',
    does: 'Turns the formats that work into original ideas for you: hook, beats, shot list, each built on a fact from your profile.',
    never: 'Never copies a script, footage or voice — the format only — and never states a fact your profile does not hold.',
    needs: 'Your approvals and declines in Review, which it reads before the next scan.',
    href: '/app/review',
  },
  {
    key: 'multiplier',
    name: 'Multiplier',
    role: 'Cuts your footage into clips',
    does: 'Transcribes your long videos and cuts them into short vertical clips with captions, against the idea you approved.',
    never: 'Never uses footage you did not upload or hold the rights to.',
    needs: 'Your uploaded footage.',
    href: null,
  },
  {
    key: 'compliance',
    name: 'Compliance',
    role: 'Checks everything before you see it',
    does: 'Runs the Originality Gate and the fact and claims checks on every idea, and checks every clip before it can be scheduled.',
    never: 'Cannot be turned off. Nothing reaches you, and nothing is scheduled, without passing it.',
    needs: 'Nothing — it runs on its own.',
    href: '/app/review',
  },
  {
    key: 'client_concierge',
    name: 'Client Concierge',
    role: 'Keeps you in the loop',
    does: 'Will send your weekly note and ledger, and ask about outcomes the platforms cannot see ("did that lead buy?").',
    never: 'Will never message anyone but you.',
    needs: 'Arrives with the Publisher.',
    href: null,
  },
  {
    key: 'publisher',
    name: 'Publisher',
    role: 'Posts to your accounts',
    does: 'Will schedule checked clips onto your plan and post them through the official platform APIs.',
    never: 'Will never post without your approval, never to an account you did not connect, and never through anything but official APIs.',
    needs: 'Connected Instagram, TikTok or YouTube accounts.',
    href: '/app/calendar',
  },
  {
    key: 'performance_analyst',
    name: 'Performance Analyst',
    role: 'Learns from your results',
    does: 'Writes your weekly note today from what happened. Once posts have results, it measures them and sets next week’s plan.',
    never: 'Never shows a projection as a result, and never fills a gap with a guess.',
    needs: 'Connected accounts and a week of posts for results.',
    href: '/app/results?tab=insights',
  },
]

export interface StateInputs {
  readonly videoEnabled: boolean
}

export function stateOf(key: AgentKey, inputs: StateInputs): AgentState {
  switch (key) {
    case 'trend_scout':
    case 'remake_producer':
    case 'compliance':
      return 'live'
    case 'multiplier':
      return inputs.videoEnabled ? 'live' : 'switched-off'
    case 'performance_analyst':
      return 'partly-live'
    case 'client_concierge':
    case 'publisher':
    default:
      return 'not-built'
  }
}

export const STATE_LABEL: Record<AgentState, string> = {
  live: 'Live',
  'partly-live': 'Partly live',
  'switched-off': 'Off until video is switched on',
  'not-built': 'Coming with the Publisher',
}

/** `agent_runs.agent` names that belong to each roster agent. */
export const RUN_NAMES: Partial<Record<AgentKey, readonly string[]>> = {
  trend_scout: ['trend_scout'],
  remake_producer: ['remake_producer'],
  compliance: ['compliance'],
}

export interface RunRow {
  readonly id: string
  readonly agent: string
  readonly status: 'ok' | 'failed' | 'refused'
  readonly usd: number
  readonly searches: number
  readonly reason: string | null
  readonly created_at: string
}

export interface AgentMonth {
  readonly runs: number
  readonly failed: number
  readonly usd: number
  readonly last: RunRow | null
}

export function monthFor(key: AgentKey, rows: readonly RunRow[]): AgentMonth {
  const names = RUN_NAMES[key] ?? []
  const mine = rows.filter((row) => names.includes(row.agent))
  return {
    runs: mine.length,
    failed: mine.filter((row) => row.status === 'failed').length,
    usd: mine.reduce((total, row) => total + (Number.isFinite(row.usd) ? row.usd : 0), 0),
    last: [...mine].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null,
  }
}

export const AGENT_LABEL: Record<string, string> = {
  trend_scout: 'Trend Scout',
  remake_producer: 'Remake Producer',
  compliance: 'Compliance',
  copilot: 'Milo',
  brand_builder: 'Brand Builder',
}

export const OUTCOME_LABEL: Record<RunRow['status'], string> = {
  ok: 'Finished',
  failed: 'Did not finish',
  refused: 'Refused before running',
}

/** The log, filtered by agent and outcome from the address bar. */
export function filterRuns(
  rows: readonly RunRow[],
  agent: string | null,
  outcome: string | null,
): readonly RunRow[] {
  return rows.filter(
    (row) => (agent === null || row.agent === agent) && (outcome === null || row.status === outcome),
  )
}
