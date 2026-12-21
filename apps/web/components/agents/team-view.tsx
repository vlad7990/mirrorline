import { Card, LogoMark } from '@mirrorline/ui'
import { ArrowRight, Ban, ChevronRight, UserRound, CheckCircle2, CircleDashed, Hand, PauseCircle } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { AGENT_ICON, DEPARTMENT_NAME, DEPARTMENT_OF } from '@/components/agents/agent-icons'
import { KpiFigure } from '@/components/kpi/kpi-figure'
import { sessions } from '@/lib/agents-page/glance'
import type { PathStep } from '@/lib/calendar/pipeline'
import {
  AGENT_LABEL,
  OUTCOME_LABEL,
  ROSTER,
  STATE_LABEL,
  type AgentMonth,
  type AgentSpec,
  type AgentState,
  type RunRow,
} from '@/lib/agents-page/roster'

/**
 * The Agents page from real rows (D216). Every figure is measured — the run
 * log, the cap — and every agent says whether it runs today.
 */

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
const USD_WHOLE = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export function SpendHeader({ monthUsd, capUsd }: { readonly monthUsd: number | null; readonly capUsd: number }) {
  const share = monthUsd === null ? 0 : Math.min(1, monthUsd / Math.max(capUsd, 0.01))
  return (
    <Card as="section" aria-labelledby="spend-heading" className="flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-label font-semibold text-text" id="spend-heading">
          AI spend this month
        </h2>
        <span className="text-label text-text">
          {monthUsd === null ? (
            'Could not read just now'
          ) : (
            <>
              <span className="machine font-semibold">{USD.format(monthUsd)}</span> of{' '}
              <span className="machine">{USD_WHOLE.format(capUsd)}</span> monthly cap
            </>
          )}
        </span>
      </div>
      <div
        aria-label={monthUsd === null ? undefined : `${Math.round(share * 100)}% of the monthly cap used`}
        className="h-2 overflow-hidden rounded-full bg-neutral-soft"
        role={monthUsd === null ? undefined : 'img'}
      >
        <div className="bar-grow h-full rounded-full bg-primary dark:bg-accent" style={{ width: `${share * 100}%` }} />
      </div>
      <p className="m-0 text-caption text-text-muted">
        One cap for the whole team. At the cap, the next run is refused before it starts and costs
        nothing.
      </p>
    </Card>
  )
}

const DOT: Record<AgentState, string> = {
  live: 'bg-success',
  'partly-live': 'bg-primary dark:bg-accent',
  'switched-off': 'bg-text-muted',
  'not-built': 'border border-border bg-transparent',
}

export function TeamLoop({ states }: { readonly states: Readonly<Record<string, AgentState>> }) {
  return (
    <Card as="section" aria-labelledby="loop-heading" className="flex flex-col gap-3.5 p-5">
      <h2 className="sr-only" id="loop-heading">
        How the seven agents hand work on
      </h2>
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-1.5 gap-y-2 p-0">
        {ROSTER.map((agent, index) => {
          const state = states[agent.key] ?? 'not-built'
          const dim = state === 'not-built' || state === 'switched-off'
          return (
            <li
              className="log-in stagger inline-flex items-center gap-1.5"
              key={agent.key}
              style={{ '--index': index } as CSSProperties}
            >
              {index > 0 ? <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" strokeWidth={1.6} /> : null}
              <span
                className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-meta font-semibold ${
                  dim ? 'border border-dashed border-border text-text-muted' : 'bg-surface-subtle text-text'
                }`}
              >
                <span aria-hidden="true" className={`size-2 rounded-full ${DOT[state]} ${state === 'live' ? 'agent-pulse' : ''}`} />
                <AgentGlyph agentKey={agent.key} className="size-4 text-text-muted" />
                {agent.name}
                <span className="sr-only">: {STATE_LABEL[state]}</span>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="m-0 flex items-start gap-2.5 text-meta text-text">
        <LogoMark className="mt-0.5 shrink-0" size={22} />
        <span>
          Solid chips run today; dashed ones are not switched on or not built yet. Nothing reaches you
          without passing Compliance.
        </span>
      </p>
    </Card>
  )
}

const STATE_ICON: Record<AgentState, ReactNode> = {
  live: <CheckCircle2 aria-hidden="true" className="size-3.5" />,
  'partly-live': <CheckCircle2 aria-hidden="true" className="size-3.5" />,
  'switched-off': <PauseCircle aria-hidden="true" className="size-3.5" />,
  'not-built': <CircleDashed aria-hidden="true" className="size-3.5" />,
}

function AgentGlyph({ agentKey, className = 'size-5' }: { readonly agentKey: AgentSpec['key']; readonly className?: string }) {
  const Icon = AGENT_ICON[agentKey]
  return <Icon aria-hidden="true" className={className} strokeWidth={1.7} />
}

export function AgentCard({
  agent,
  state,
  month,
  lastWork,
  index,
  pill,
  status,
}: {
  readonly agent: AgentSpec
  readonly state: AgentState
  readonly month: AgentMonth | null
  readonly lastWork: string | null
  readonly index: number
  /** The board's derived state pill (D217), which replaces the build-state pill. */
  readonly pill?: ReactNode
  /** The board's activity, progress and history (D217). */
  readonly status?: ReactNode
}) {
  const live = state === 'live' || state === 'partly-live'
  return (
    <li className={`log-in stagger min-w-0 ${agent.key === 'compliance' ? 'xl:col-span-2' : ''}`} style={{ '--index': index } as CSSProperties}>
      <Card
        as="article"
        aria-labelledby={`agent-${agent.key}`}
        className={`agent-card flex h-full flex-col gap-3 p-5 ${live ? '' : 'opacity-90'} ${agent.key === 'compliance' ? 'border-accent/60' : ''}`}
      >
        <span className="text-caption font-semibold uppercase tracking-[0.06em] text-text-muted" data-department>
          {DEPARTMENT_NAME[DEPARTMENT_OF[agent.key]]}
        </span>
        <div className="flex items-start justify-between gap-2">
          <span
            aria-hidden="true"
            className={`agent-avatar grid size-11 shrink-0 place-items-center rounded-full ${
              agent.key === 'compliance'
                ? 'bg-accent-soft text-on-accent-soft ring-2 ring-accent'
                : live
                  ? 'bg-surface-subtle text-text'
                  : 'border border-dashed border-border text-text-muted'
            }`}
          >
            <AgentGlyph agentKey={agent.key} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="m-0 font-heading text-subtitle text-text" id={`agent-${agent.key}`}>
              {agent.name}
            </h3>
            <span className="text-caption text-text-muted">
              {agent.role}
              {pill ? ` · ${STATE_LABEL[state]}` : ''}
            </span>
          </div>
          {pill ?? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-caption ${
              live ? 'bg-success-soft text-on-success-soft' : 'bg-neutral-soft text-on-neutral-soft'
            }`}
          >
            {STATE_ICON[state]}
            {STATE_LABEL[state]}
          </span>
          )}
        </div>

        {status}

        <p className="m-0 text-meta text-text">{agent.does}</p>

        {lastWork ? (
          <p className="m-0 rounded-md bg-surface-subtle px-3 py-2 text-meta text-text">
            <span className="font-medium">Latest: </span>
            {lastWork}
          </p>
        ) : null}

        {month && month.runs > 0 ? (
          <dl className="m-0 grid grid-cols-3 gap-2 text-caption">
            <div>
              <dt className="text-text-muted">Runs this month</dt>
              <dd className="machine m-0 text-label font-semibold text-text">
                <KpiFigure unit="count" value={month.runs} />
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">Cost</dt>
              <dd className="machine m-0 text-label font-semibold text-text">{USD.format(month.usd)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Last run</dt>
              <dd className="m-0 text-label text-text">
                {month.last ? OUTCOME_LABEL[month.last.status] : '—'}
              </dd>
            </div>
          </dl>
        ) : null}

        <div className="mt-auto flex flex-col gap-1.5 border-t border-border pt-3 text-caption">
          <span className="flex gap-1.5 text-text">
            <Ban aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-text-muted" />
            <span>
              <span className="font-medium">Its limits: </span>
              {agent.never}
            </span>
          </span>
          <span className="flex gap-1.5 text-text-muted">
            <Hand aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="font-medium text-text">Needs from you: </span>
              {agent.needs}
            </span>
          </span>
          {agent.href && live ? (
            <Link className="mt-1 inline-flex items-center gap-1 font-medium text-primary dark:text-accent" href={agent.href}>
              See its work
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          ) : null}
        </div>
      </Card>
    </li>
  )
}

export function WaitingOnYou({
  ideas,
  toFilm,
  next,
}: {
  readonly ideas: number
  readonly toFilm: number
  readonly next: PathStep | null
}) {
  const lines: { text: string; href: string | null }[] = []
  if (ideas > 0) lines.push({ text: `${ideas} ${ideas === 1 ? 'idea' : 'ideas'} to approve or decline`, href: '/app/review' })
  if (toFilm > 0) lines.push({ text: `${toFilm} approved ${toFilm === 1 ? 'idea' : 'ideas'} to film`, href: '/app/calendar' })
  if (next && !lines.some((line) => line.href === next.href)) {
    lines.push({ text: `${next.label} — ${next.detail}`, href: next.opensSoon ? null : next.href })
  }
  return (
    <Card as="section" aria-labelledby="waiting-heading" className="flex flex-col gap-3 p-5" tone="ink">
      {/* The ink card's own eyebrow, as Home's learning loop uses: the shared
          Eyebrow's size fails contrast in gold on ink. */}
      <span className="text-caption font-semibold uppercase tracking-[0.06em] text-accent">Waiting on you</span>
      <h2 className="m-0 font-heading text-title text-on-ink" id="waiting-heading">
        {lines.length === 0 ? 'Nothing right now' : 'The agents need you for'}
      </h2>
      {lines.length === 0 ? (
        <p className="m-0 text-meta text-on-ink/80">They will ask here when they do.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lines.map((line) => (
            <li className="text-body text-on-ink" key={line.text}>
              {line.href ? (
                <Link className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline" href={line.href}>
                  {line.text}
                  <ArrowRight aria-hidden="true" className="size-4 text-accent" />
                </Link>
              ) : (
                line.text
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const LINK_FOR: Record<string, string> = {
  trend_scout: '/app/trends',
  remake_producer: '/app/review',
  compliance: '/app/review',
  brand_builder: '/app/brand-kit',
}

export function ActivityLog({
  rows,
  total,
  agent,
  outcome,
  agents,
  timeZone,
}: {
  readonly rows: readonly RunRow[] | null
  readonly total: number
  readonly agent: string | null
  readonly outcome: string | null
  readonly agents: readonly string[]
  /** The workspace's zone, so a 10:53 PM scan reads 10:53 PM (D217). */
  readonly timeZone: string
}) {
  const when = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const chip = (active: boolean) =>
    `inline-flex min-h-8 items-center rounded-full border px-3 text-caption ${
      active ? 'border-primary text-primary dark:border-accent dark:text-accent' : 'border-border text-text-muted hover:text-text'
    }`
  const href = (nextAgent: string | null, nextOutcome: string | null) => {
    const params = new URLSearchParams()
    if (nextAgent) params.set('agent', nextAgent)
    if (nextOutcome) params.set('outcome', nextOutcome)
    const query = params.toString()
    return `/app/agents${query ? `?${query}` : ''}#activity`
  }
  return (
    <Card as="section" aria-labelledby="activity-heading" className="flex scroll-mt-20 flex-col gap-4 p-5" id="activity">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-heading text-title text-text" id="activity-heading">
          Activity log
        </h2>
        <p className="m-0 text-meta text-text-muted">
          Every agent run this month, grouped by the piece of work it was part of. Open one to see each run, what it cost and how it ended.
        </p>
      </div>
      <nav aria-label="Filter the activity log" className="flex flex-wrap gap-2" data-print-hide>
        <Link aria-current={agent === null ? 'true' : undefined} className={chip(agent === null)} href={href(null, outcome)} scroll={false}>
          All agents
        </Link>
        {agents.map((name) => (
          <Link aria-current={agent === name ? 'true' : undefined} className={chip(agent === name)} href={href(name, outcome)} key={name} scroll={false}>
            {AGENT_LABEL[name] ?? name}
          </Link>
        ))}
        <span aria-hidden="true" className="mx-1 w-px self-stretch bg-border" />
        {(['ok', 'failed', 'refused'] as const).map((key) => (
          <Link
            aria-current={outcome === key ? 'true' : undefined}
            className={chip(outcome === key)}
            href={href(agent, outcome === key ? null : key)}
            key={key}
            scroll={false}
          >
            {OUTCOME_LABEL[key]}
          </Link>
        ))}
      </nav>
      {rows === null ? (
        <p className="m-0 text-body text-text-muted">We could not read the log just now. Nothing is lost.</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-body text-text-muted">
          {total === 0 ? 'No agent has run this month yet.' : 'No runs match these filters.'}
        </p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0" data-testid="activity-sessions">
          {sessions(rows).map((session, index) => {
            const anyWhy = session.rows.some((row) => row.reason)
            const failed = session.failed > 0
            return (
              <li className="log-in stagger" key={session.id} style={{ '--index': Math.min(index, 8) } as CSSProperties}>
                <details className="group rounded-lg border border-border bg-surface open:bg-surface-subtle/40" open={index === 0}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-90" />
                    <span className="machine min-w-[8.5rem] text-caption text-text-muted">{when.format(new Date(session.startedAt))}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-meta font-semibold text-text">{session.title}</span>
                      <span className="truncate text-caption text-text-muted">{session.chain}</span>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-caption ${failed ? 'bg-danger-soft text-on-danger-soft' : 'bg-success-soft text-on-success-soft'}`}
                    >
                      {failed ? `${session.failed} did not finish` : 'All finished'}
                    </span>
                    <span className="machine w-16 text-right text-meta font-semibold text-text">{USD.format(session.usd)}</span>
                  </summary>
                  <div className="overflow-x-auto border-t border-border px-4 pb-3">
                    <table className="w-full min-w-[520px] border-collapse text-left">
                      <thead>
                        <tr className="text-caption text-text-muted">
                          <th className="py-2 font-medium" scope="col">When</th>
                          <th className="py-2 font-medium" scope="col">Agent</th>
                          <th className="py-2 font-medium" scope="col">Outcome</th>
                          <th className="py-2 text-right font-medium" scope="col">Cost</th>
                          {anyWhy ? <th className="py-2 ps-4 font-medium" scope="col">Why</th> : null}
                        </tr>
                      </thead>
                      <tbody>
                        {session.rows.map((row) => (
                          <tr className="border-t border-border align-top text-meta" key={row.id}>
                            <td className="machine whitespace-nowrap py-2 pe-3 text-text-muted">{when.format(new Date(row.created_at))}</td>
                            <td className="whitespace-nowrap py-2 pe-3 text-text">
                              {LINK_FOR[row.agent] ? (
                                <Link className="text-primary underline-offset-4 hover:underline dark:text-accent" href={LINK_FOR[row.agent]!}>
                                  {AGENT_LABEL[row.agent] ?? row.agent}
                                </Link>
                              ) : (
                                (AGENT_LABEL[row.agent] ?? row.agent)
                              )}
                            </td>
                            <td className={`whitespace-nowrap py-2 pe-3 ${row.status === 'ok' ? 'text-text' : 'text-text-muted'}`}>
                              {OUTCOME_LABEL[row.status]}
                              {row.searches > 0 ? <span className="text-text-muted"> · {row.searches} searches</span> : null}
                            </td>
                            <td className="machine whitespace-nowrap py-2 text-right text-text">{USD.format(row.usd)}</td>
                            {anyWhy ? <td className="py-2 ps-4 text-text-muted">{row.reason ?? '—'}</td> : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

/**
 * The eighth seat at the table (D218): the client. The loop has two places a
 * person decides, and a few things only a person can give; this card names
 * them, each linked to where it is done.
 */
export function YouCard({ index, ideasWaiting, toFilm }: { readonly index: number; readonly ideasWaiting: number; readonly toFilm: number }) {
  const items: { label: string; detail: string; href: string }[] = [
    {
      label: 'Approve or decline ideas',
      detail: ideasWaiting > 0 ? `${ideasWaiting} waiting in Review now. A decline teaches the next scan.` : 'Nothing waiting. A decline teaches the next scan.',
      href: '/app/review',
    },
    {
      label: 'Film what you approved',
      detail: toFilm > 0 ? `${toFilm} ${toFilm === 1 ? 'idea is' : 'ideas are'} on your To film list.` : 'Your To film list is empty.',
      href: '/app/calendar',
    },
    { label: 'Connect your accounts', detail: 'The Publisher and Analyst start once an account is connected.', href: '/app/settings' },
    { label: 'Keep your profile true', detail: 'Every idea is built on a fact from it.', href: '/app/brand-kit' },
  ]
  return (
    <li className="log-in stagger min-w-0" style={{ '--index': index } as CSSProperties}>
      <Card as="section" aria-labelledby="agent-you" className="agent-card flex h-full flex-col gap-3 p-5" tone="ink">
        <span className="text-caption font-semibold uppercase tracking-[0.06em] text-on-ink-muted">You</span>
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="agent-avatar grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-on-accent-soft">
            <UserRound className="size-5" strokeWidth={1.8} />
          </span>
          <div className="flex flex-col">
            <h3 className="m-0 font-heading text-subtitle text-on-ink" id="agent-you">
              Your part in the loop
            </h3>
            <span className="text-caption text-on-ink-muted">The decisions only you make</span>
          </div>
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((item) => (
            <li key={item.label}>
              <Link className="group flex items-start gap-2 rounded-md px-1 py-1 hover:bg-white/5" href={item.href}>
                <ArrowRight aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
                <span className="flex flex-col">
                  <span className="text-meta font-medium text-on-ink">{item.label}</span>
                  <span className="text-caption text-on-ink-muted">{item.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </li>
  )
}
