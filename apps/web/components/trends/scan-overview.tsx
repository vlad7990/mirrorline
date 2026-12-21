import { Card, Eyebrow } from '@mirrorline/ui'
import { ArrowRight, History, Sparkles } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import type { ReportSource } from '@/lib/niche-scan/report'
import type { LearningSummary } from '@/lib/review/review-kinds'
import type { IdeaState } from '@/lib/trends/idea-status'
import type { FormatChanges, ScanHistoryItem } from '@/lib/trends/scan-history'
import { formatReportDate } from '@/lib/workspace/timezone'

/**
 * The Niche Scan page's overview (D210): the scan at a glance, a way to jump
 * between its sections, what the next scan will learn from, and what changed
 * since the last one. Screen only — none of it prints.
 */

const LINK = 'inline-flex items-center gap-1 text-label font-medium text-primary underline-offset-4 hover:underline dark:text-accent'

function Tile({
  index,
  label,
  value,
  note,
}: {
  readonly index: number
  readonly label: string
  readonly value: ReactNode
  readonly note?: ReactNode
}) {
  return (
    <li
      className="log-in stagger flex min-w-0 flex-col gap-1 rounded-lg border border-border p-4"
      style={{ '--index': index } as CSSProperties}
    >
      <span className="text-caption text-text-muted">{label}</span>
      <span className="machine text-[1.5rem] leading-none font-semibold text-text">{value}</span>
      {note ? <span className="text-caption text-text-muted">{note}</span> : null}
    </li>
  )
}

export function ScanSummary({
  scannedAt,
  timeZone,
  formatCount,
  sources,
  ideas,
  changes,
}: {
  readonly scannedAt: string | null
  readonly timeZone?: string | null
  readonly formatCount: number
  readonly sources: readonly ReportSource[]
  readonly ideas: Readonly<Record<IdeaState, number>> | null
  readonly changes: FormatChanges | null
}) {
  const posts = sources.filter((source) => source.kind === 'post').length
  const guides = sources.length - posts
  const totalIdeas = ideas ? ideas.waiting + ideas.ready + ideas.declined : 0
  return (
    <section aria-label="This scan at a glance" data-print-hide>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
        <Tile
          index={0}
          label="Last scan"
          value={(scannedAt ? formatReportDate(scannedAt, timeZone)?.replace(/ \d{4}$/, '') : null) ?? '—'}
        />
        <Tile
          index={1}
          label="Formats found"
          note={
            changes && changes.added.length > 0
              ? `${changes.added.length} new since your last scan`
              : changes
                ? 'Same formats as your last scan'
                : null
          }
          value={formatCount}
        />
        <Tile
          index={2}
          label="Evidence"
          note={`${posts} from real posts · ${guides} from guides`}
          value={`${posts}/${sources.length}`}
        />
        <Tile
          index={3}
          label="Ideas"
          note={
            ideas === null
              ? null
              : ideas.waiting > 0
                ? `${ideas.waiting} waiting for you`
                : `${ideas.ready} ready to film`
          }
          value={totalIdeas}
        />
      </ul>
    </section>
  )
}

const SECTIONS = [
  { id: 'formats', label: 'Formats' },
  { id: 'signals', label: 'Hooks and topics' },
  { id: 'examples', label: 'Examples' },
  { id: 'sources', label: 'Sources' },
  { id: 'your-ideas', label: 'Your ideas' },
] as const

/** Jump links to the report's sections (D210): the report is long. */
export function SectionNav() {
  return (
    <nav
      aria-label="Report sections"
      className="sticky top-0 z-10 -mx-1 overflow-x-auto bg-background/90 px-1 py-2 backdrop-blur-sm"
      data-print-hide
    >
      <ul className="m-0 flex w-max list-none gap-2 p-0">
        {SECTIONS.map((section) => (
          <li key={section.id}>
            <a
              className="inline-flex rounded-full border border-border px-3 py-1.5 text-label text-text transition-colors hover:border-primary hover:text-primary dark:hover:border-accent dark:hover:text-accent"
              href={`#${section.id}`}
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * "Your next scan will use" (D210): the client's own decisions, which the
 * script agent reads before writing ideas (D190), shown beside the button
 * that starts it.
 */
export function NextScanLearning({ learning }: { readonly learning: LearningSummary | null }) {
  if (learning === null) return null
  const nothing = learning.approved === 0 && learning.declined === 0
  const topReasons = learning.reasons.slice(0, 3)
  return (
    <Card as="section" aria-labelledby="next-scan-heading" className="flex flex-col gap-2 p-5" data-print-hide>
      <div className="flex items-center gap-2">
        <Sparkles aria-hidden="true" className="size-4 text-primary dark:text-accent" />
        <h2 className="m-0 text-label font-semibold text-text" id="next-scan-heading">
          Your next scan will use
        </h2>
      </div>
      {nothing ? (
        <p className="m-0 text-meta text-text-muted">
          Nothing yet. Approve or decline ideas in Review and the agent that writes them reads your
          decisions before the next scan.
        </p>
      ) : (
        <>
          <p className="m-0 text-body text-text">
            <span className="machine font-semibold">{learning.approved}</span>{' '}
            {learning.approved === 1 ? 'idea' : 'ideas'} you approved ·{' '}
            <span className="machine font-semibold">{learning.declined}</span>{' '}
            {learning.declined === 1 ? 'idea' : 'ideas'} you declined
          </p>
          {topReasons.length > 0 ? (
            <ul aria-label="Your most common reasons" className="m-0 flex list-none flex-wrap gap-2 p-0">
              {topReasons.map((reason) => (
                <li
                  className="rounded-full bg-neutral-soft px-2.5 py-1 text-caption text-on-neutral-soft"
                  key={reason.key}
                >
                  {reason.label} · {reason.count}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="m-0 text-meta text-text-muted">
            It won’t repeat what you declined, and leans towards what you approved. Your notes steer
            it; they are never quoted as facts.
          </p>
        </>
      )}
      <Link className={LINK} href="/app/review">
        Open Review
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </Card>
  )
}

const STATUS_WORD: Record<string, string> = {
  complete: 'Complete',
  running: 'Running',
  failed: 'Did not finish',
}

/** The last few scans, and what changed between the latest two (D210). */
export function ScanHistoryCard({
  history,
  changes,
  timeZone,
}: {
  readonly history: readonly ScanHistoryItem[]
  readonly changes: FormatChanges | null
  readonly timeZone?: string | null
}) {
  if (history.length === 0) return null
  return (
    <Card as="section" aria-labelledby="scan-history-heading" className="flex flex-col gap-4 p-5" data-print-hide>
      <div className="flex items-center gap-2">
        <History aria-hidden="true" className="size-4 text-text-muted" />
        <h2 className="m-0 text-label font-semibold text-text" id="scan-history-heading">
          Your scans
        </h2>
      </div>

      {changes ? (
        <div className="flex flex-col gap-2">
          <Eyebrow>Since your last scan</Eyebrow>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {changes.added.map((name) => (
              <li className="rounded-full bg-primary/10 px-2.5 py-1 text-caption text-text dark:bg-accent/15" key={`new-${name}`}>
                New · {name}
              </li>
            ))}
            {changes.kept.map((name) => (
              <li className="rounded-full border border-border px-2.5 py-1 text-caption text-text" key={`kept-${name}`}>
                Still working · {name}
              </li>
            ))}
            {changes.dropped.map((name) => (
              <li className="rounded-full border border-dashed border-border px-2.5 py-1 text-caption text-text-muted" key={`gone-${name}`}>
                Not found this time · {name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="m-0 flex list-none flex-col p-0">
        {history.map((item, index) => (
          <li
            className="log-in stagger flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border py-2.5 first:border-t-0 first:pt-0"
            key={item.id}
            style={{ '--index': index } as CSSProperties}
          >
            <span className="min-w-0 text-body text-text">
              {item.niche}
              <span className="ms-2 text-meta text-text-muted">
                {formatReportDate(item.at, timeZone)}
              </span>
            </span>
            <span className="flex items-center gap-3 text-meta text-text-muted">
              {item.status === 'complete' ? `${item.formatCount} formats` : STATUS_WORD[item.status] ?? item.status}
              {item.status === 'complete' ? (
                <Link className={LINK} href={`/app/report/${item.id}`} prefetch={false}>
                  Report
                </Link>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
