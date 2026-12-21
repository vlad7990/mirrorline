import { PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'

import { ActivityLog, AgentCard, SpendHeader, TeamLoop, WaitingOnYou } from '@/components/agents/team-view'
import { PrintButton } from '@/components/studio/print-button'
import { readAgents } from '@/lib/agents-page/read-agents'
import { filterRuns, monthFor, ROSTER, stateOf, type AgentState } from '@/lib/agents-page/roster'

export const metadata: Metadata = { title: 'Agents' }

type Params = Record<string, string | string[] | undefined>

function one(params: Params, key: string): string | null {
  const value = params[key]
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' && first !== '' ? first : null
}

/**
 * S8 · Agents (D216).
 *
 * The page used to draw `@mirrorline/mock`'s team for every account. It now
 * shows this account's real team: spend against the one monthly cap, each
 * agent's honest state, its runs and cost this month from `agent_runs`, its
 * latest real work, what it never does, what waits on the client, and the
 * run log itself. The On/Off switches are gone: they saved nothing and no
 * agent read them. A real pause is a separate, migration-gated change.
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

  return (
    <div className="flex min-w-0 flex-col gap-6" data-print-region>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          description="What each agent does, what it never does, what it has done for you this month, and what it is waiting on."
          eyebrow="Your AI team"
          title="Seven agents, one loop"
        />
        <span data-print-hide>
          <PrintButton />
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SpendHeader capUsd={data.capUsd} monthUsd={data.monthUsd} />
        <WaitingOnYou ideas={data.waiting.ideas} next={data.waiting.next} toFilm={data.waiting.toFilm} />
      </div>

      <TeamLoop states={states} />

      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3" aria-label="The seven agents">
        {ROSTER.map((agent, index) => (
          <AgentCard
            agent={agent}
            index={index}
            key={agent.key}
            lastWork={data.lastWork[agent.key] ?? null}
            month={runs === null ? null : monthFor(agent.key, runs)}
            state={states[agent.key] ?? 'not-built'}
          />
        ))}
      </ul>

      <ActivityLog
        agent={agentFilter}
        agents={agentsInLog}
        outcome={outcomeFilter}
        rows={runs === null ? null : filterRuns(runs, agentFilter, outcomeFilter)}
        total={runs?.length ?? 0}
      />
    </div>
  )
}
