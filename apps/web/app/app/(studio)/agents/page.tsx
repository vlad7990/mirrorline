import { PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'

import { approveDraft } from '@/app/app/(studio)/trends/draft-actions'
import { ApprovalCard, BoardHeader, BoardPill, CardStatus } from '@/components/agents/board-view'
import { FlowMap } from '@/components/agents/flow-map'
import { MonthGlance } from '@/components/agents/month-glance'
import { ActivityLog, AgentCard, SpendHeader, TeamLoop, WaitingOnYou, YouCard } from '@/components/agents/team-view'
import { PrintButton } from '@/components/studio/print-button'
import { deriveBoard, headerSummary, type AgentBoard } from '@/lib/agents-page/board'
import { handoffsFrom } from '@/lib/agents-page/flow'
import { dailyRuns, sessions } from '@/lib/agents-page/glance'
import { readAgents } from '@/lib/agents-page/read-agents'
import { filterRuns, monthFor, ROSTER, stateOf, type AgentKey, type AgentState } from '@/lib/agents-page/roster'

export const metadata: Metadata = { title: 'Agents' }

type Params = Record<string, string | string[] | undefined>

function one(params: Params, key: string): string | null {
  const value = params[key]
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' && first !== '' ? first : null
}

/**
 * S8 · Agents (D216, board added in D217).
 *
 * D216 made the page honest: real spend, real runs, what each agent never
 * does. D217 adds the live board on top, from the Agent Page spec of
 * 21 December: one derivation of each agent's state feeding the header line,
 * the flow map and the cards; a flow map whose pulses are real handoffs from
 * the run log; cards grouped by department; and the Compliance approval card,
 * which approves through the same action Review uses.
 */
export default async function AgentsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const agentFilter = one(params, 'agent')
  const outcomeFilter = one(params, 'outcome')

  const data = await readAgents()
  const states: Record<string, AgentState> = Object.fromEntries(
    ROSTER.map((agent) => [agent.key, stateOf(agent.key, { videoEnabled: data.videoEnabled })]),
  )
  const runs = data.runs
  const agentsInLog = runs === null ? [] : [...new Set(runs.map((row) => row.agent))]

  const running = new Set<AgentKey>(
    ROSTER.filter((agent) => {
      const state = states[agent.key]
      return state === 'live' || state === 'partly-live'
    }).map((agent) => agent.key),
  )
  const inputs = { running, jobs: data.jobs, waiting: data.waitingIdeas ?? [], runs: runs ?? [] }
  const boards: Record<string, AgentBoard> = Object.fromEntries(
    ROSTER.map((agent) => [agent.key, deriveBoard(agent.key, inputs)]),
  )
  const summary = headerSummary(Object.values(boards))
  const handoffs = handoffsFrom(runs ?? [])
  const lastHandoff = handoffs[handoffs.length - 1] ?? null
  const latestSession = runs ? sessions(runs)[0] : undefined
  const replay = latestSession
    ? handoffsFrom(latestSession.rows)
    : []
  const replayLabel = latestSession
    ? `${latestSession.title.toLowerCase()} from ${new Intl.DateTimeFormat('en-US', { timeZone: data.timeZone, month: 'short', day: 'numeric' }).format(new Date(latestSession.startedAt))}`
    : null
  const now = new Date(data.readAt)
  const monthName = new Intl.DateTimeFormat('en-US', { timeZone: data.timeZone, month: 'long' }).format(now)
  const complianceWaiting = boards.compliance?.state === 'waiting'

  return (
    <div className="flex min-w-0 flex-col gap-6" data-print-region>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          description="What each agent is doing now, what it never does, what it has done for you this month, and what it is waiting on."
          eyebrow="Your AI team"
          title="Seven agents, one loop"
        />
        <span data-print-hide>
          <PrintButton />
        </span>
      </div>

      <BoardHeader
        lastHandoff={lastHandoff}
        readAt={data.readAt}
        summary={summary}
        timeZone={data.timeZone}
        workspaceName={data.workspaceName}
      />

      {complianceWaiting && data.waitingIdeas ? <ApprovalCard approve={approveDraft} ideas={data.waitingIdeas} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SpendHeader capUsd={data.capUsd} monthUsd={data.monthUsd} />
        <WaitingOnYou ideas={data.waiting.ideas} next={data.waiting.next} toFilm={data.waiting.toFilm} />
      </div>

      <MonthGlance
        days={runs ? dailyRuns(runs, now, data.timeZone) : []}
        ideas={data.ideas}
        monthName={monthName}
        runs={runs ? runs.length : null}
      />

      <TeamLoop states={states} />

      <section aria-label="How work moves between your agents" className="hidden rounded-lg border border-border bg-surface p-4 md:block">
        <FlowMap
          events={handoffs}
          nodes={ROSTER.map((agent) => ({
            key: agent.key,
            name: agent.name,
            state: boards[agent.key]?.state ?? 'idle',
            runs: runs ? monthFor(agent.key, runs).runs : 0,
            activity: boards[agent.key]?.activity ?? '',
          }))}
          replay={replay}
          replayLabel={replayLabel}
        />
        <p className="m-0 mt-2 text-caption text-text-muted">
          A dot travels a line only when one agent really hands work to the next. A still map means nothing
          is moving right now. Every path to the Publisher passes through Compliance.
        </p>
      </section>

      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3" aria-label="The seven agents">
        {ROSTER.map((agent, index) => {
          const board = boards[agent.key] as AgentBoard
          return (
            <AgentCard
              agent={agent}
              index={index}
              key={agent.key}
              lastWork={data.lastWork[agent.key] ?? null}
              month={runs === null ? null : monthFor(agent.key, runs)}
              pill={<BoardPill state={board.state} />}
              state={states[agent.key] ?? 'not-built'}
              status={<CardStatus board={board} timeZone={data.timeZone} />}
            />
          )
        })}
        <YouCard ideasWaiting={data.waiting.ideas} index={ROSTER.length} toFilm={data.waiting.toFilm} />
      </ul>

      <ActivityLog
        agent={agentFilter}
        agents={agentsInLog}
        outcome={outcomeFilter}
        rows={runs === null ? null : filterRuns(runs, agentFilter, outcomeFilter)}
        timeZone={data.timeZone}
        total={runs?.length ?? 0}
      />
    </div>
  )
}
