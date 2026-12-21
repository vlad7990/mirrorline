import { Card } from '@mirrorline/ui'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import Link from 'next/link'

import { ApproveButton } from '@/components/agents/approve-button'
import { BoardRefresh } from '@/components/agents/board-refresh'
import { BOARD_LABEL, type AgentBoard, type BoardState, type HeaderSummary } from '@/lib/agents-page/board'
import type { Handoff } from '@/lib/agents-page/flow'
import type { WaitingIdea } from '@/lib/agents-page/read-agents'
import { ROSTER } from '@/lib/agents-page/roster'
import type { ApproveDraftResult } from '@/lib/drafts/approve-reply'
import { relativeTime } from '@/lib/home/agent-activity'

/** The Agent board's server parts (D217): header strip, approval card, card status. */

const PILL: Record<BoardState, string> = {
  working: 'bg-success-soft text-on-success-soft',
  waiting: 'bg-accent-soft text-on-accent-soft',
  attention: 'bg-danger-soft text-on-danger-soft',
  paused: 'bg-warning-soft text-on-warning-soft',
  scheduled: 'bg-neutral-soft text-on-neutral-soft',
  idle: 'bg-neutral-soft text-on-neutral-soft',
  'not-running': 'border border-dashed border-border text-text-muted',
}

const NAME = Object.fromEntries(ROSTER.map((agent) => [agent.key, agent.name])) as Record<string, string>

export function BoardPill({ state }: { readonly state: BoardState }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium ${PILL[state]}`}
      data-board-state={state}
    >
      {state === 'working' ? <span aria-hidden="true" className="agent-pulse size-1.5 rounded-full bg-success" /> : null}
      {BOARD_LABEL[state]}
    </span>
  )
}

export function BoardHeader({
  workspaceName,
  timeZone,
  summary,
  lastHandoff,
  readAt,
}: {
  readonly workspaceName: string
  readonly timeZone: string
  readonly summary: HeaderSummary
  readonly lastHandoff: Handoff | null
  readonly readAt: string
}) {
  const now = new Date(readAt)
  const date = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(now)
  return (
    <Card as="section" aria-labelledby="board-heading" className="flex flex-col gap-1.5 p-5" data-testid="board-header">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="m-0 text-label font-semibold text-text" id="board-heading">
          {workspaceName} · {date}
        </h2>
        <BoardRefresh readAt={readAt} />
      </div>
      <p className="m-0 text-meta text-text" data-testid="board-summary">
        {summary.line}
      </p>
      <p className="m-0 text-caption text-text-muted" data-testid="board-last-handoff">
        {lastHandoff
          ? `Last handoff: ${NAME[lastHandoff.from]} → ${NAME[lastHandoff.to]}, ${lastHandoff.carries}, ${relativeTime(lastHandoff.at, now)}`
          : 'No handoffs this month yet.'}
      </p>
    </Card>
  )
}

/**
 * The Compliance card while ideas wait: what is ready, the checks it passed,
 * Approve (the same action as Review) and Review for the whole queue, oldest
 * first. Nothing here publishes.
 */
export function ApprovalCard({
  ideas,
  approve,
}: {
  readonly ideas: readonly WaitingIdea[]
  readonly approve: (draftId: unknown) => Promise<ApproveDraftResult>
}) {
  const oldest = ideas[0]
  if (!oldest) return null
  return (
    <Card
      as="section"
      aria-labelledby="approval-heading"
      className="flex flex-col gap-4 border-2 border-accent p-5"
      data-testid="approval-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-caption font-semibold uppercase tracking-[0.06em] text-text-muted">
            Compliance · waiting on you
          </span>
          <h2 className="m-0 font-heading text-subtitle text-text" id="approval-heading">
            “{oldest.title}” passed every check
          </h2>
          {ideas.length > 1 ? (
            <span className="text-meta text-text-muted">
              Oldest of {ideas.length} ideas waiting. Review shows them in order, one at a time.
            </span>
          ) : null}
        </div>
        <BoardPill state="waiting" />
      </div>

      <ul aria-label="Checks it passed" className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2">
        {oldest.checks.map((check) => (
          <li className="flex items-start gap-2 text-meta text-text" key={check}>
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            {check}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <ApproveButton approve={approve} draftId={oldest.id} />
        <Link className="inline-flex h-11 items-center gap-1 px-2 font-medium text-primary dark:text-accent" href="/app/review">
          Review the full idea
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <p className="m-0 flex items-start gap-2 text-caption text-text-muted">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Approving does not post anything. An approved idea goes to your To film list; nothing reaches the
        Publisher without passing Compliance.
      </p>
    </Card>
  )
}

/** The board's part of each agent card: activity, progress and recent history. */
export function CardStatus({ board, timeZone }: { readonly board: AgentBoard; readonly timeZone: string }) {
  const when = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <div className="flex flex-col gap-2" data-testid={`board-${board.key}`}>
      <p className="m-0 text-meta font-medium text-text" data-activity>
        {board.activity}
      </p>
      {board.state === 'working' ? (
        board.steps ? (
          <div
            aria-label={`${board.steps.done} of ${board.steps.total} steps`}
            className="h-1.5 overflow-hidden rounded-full bg-neutral-soft"
            role="img"
          >
            <div className="h-full rounded-full bg-success" style={{ width: `${(board.steps.done / board.steps.total) * 100}%` }} />
          </div>
        ) : (
          <div aria-label="Working — no step count to show" className="board-indeterminate h-1.5 overflow-hidden rounded-full bg-neutral-soft" role="img">
            <div className="h-full w-1/3 rounded-full bg-success" />
          </div>
        )
      ) : null}
      {board.history.length > 0 ? (
        <details className="group text-caption">
          <summary className="cursor-pointer list-none font-medium text-primary dark:text-accent">
            Recent work ({board.history.length})
          </summary>
          <ol className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
            {board.history.map((line, index) => (
              <li className="flex gap-2 text-text" key={`${line.at}-${index}`}>
                <span className="machine w-[7.5rem] shrink-0 text-text-muted">{when.format(new Date(line.at))}</span>
                {line.text}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  )
}

