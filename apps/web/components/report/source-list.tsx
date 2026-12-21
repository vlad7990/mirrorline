import { Card, Eyebrow } from '@mirrorline/ui'

import type { ReportSource } from '@/lib/niche-scan/report'
import { sourceLabel } from '@/lib/report/source-label'

/**
 * Every page a scan read, numbered, with its kind beside it.
 *
 * ============================================================================
 * Why this moved out of `niche-report-panel.tsx`
 * ============================================================================
 *
 * It was written for the Niche Scan panel and it was the only place a client
 * could see *which* sources a scan consulted. The $79 report printed the
 * **count** — "Sources consulted — 4" — and never named one, so the single
 * number offered as a count could not be checked by the person paying for it,
 * and no finding could be followed back to where it came from (V31-3).
 *
 * Two ways to fix that: write a second list for the report, or use this one.
 * A second list is a second place for the post-versus-guide wording to drift,
 * and that wording is the load-bearing part — it is what stops a *guide* being
 * read as evidence that a format performs. So the component moved here and both
 * surfaces import it. Nothing about how it renders changed.
 *
 * It is a plain component rather than a report *section*: it renders inside
 * `ScanMetrics`, beside the counts it makes auditable, so the report's
 * component inventory (`REPORT_COMPONENTS`) is unchanged.
 */

const SOURCE_KIND_LABELS: Record<ReportSource['kind'], string> = {
  post: 'post',
  guide: 'guide',
}

export function SourceList({
  sources,
  examples = [],
}: {
  sources: readonly ReportSource[]
  /** D210: the report's examples, so an untitled post can be named by its format. */
  examples?: readonly { readonly url: string; readonly formatName: string }[]
}) {
  const formatByUrl = new Map(examples.map((example) => [example.url, example.formatName]))
  return (
    <Card className="p-5">
      <Eyebrow>Sources</Eyebrow>
      <p className="mt-2 max-w-prose text-meta text-text-muted">
        Every page this scan read. A <strong className="font-medium">post</strong> is a public post
        we read a format off; a <strong className="font-medium">guide</strong> is an article about
        the niche — industry guidance, not evidence that a format is working.
      </p>
      <ol className="mt-3 space-y-2 text-meta text-text-muted">
        {sources.map((source, index) => {
          const label = sourceLabel(source, formatByUrl)
          return (
          <li className="flex gap-2" key={source.url}>
            <span className="machine shrink-0 text-text-muted">{index + 1}.</span>
            <span className="min-w-0">
              <a
                className="font-medium text-primary underline underline-offset-4 dark:text-accent"
                href={source.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {label.title}
              </a>{' '}
              {label.showDomain ? <span className="text-text-muted">{source.domain}</span> : null}{' '}
              <span className="rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
                {SOURCE_KIND_LABELS[source.kind]}
              </span>
            </span>
          </li>
          )
        })}
      </ol>
    </Card>
  )
}
