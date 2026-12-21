'use client'

import { AlertBar } from '@mirrorline/ui'
import { Check, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import {
  SCAN_ETA_MINUTES,
  isJobPending,
  isRestarting,
  type JobSummary,
} from '@/lib/jobs/types'

/**
 * What the Niche Scan is doing right now (D119).
 *
 * The scan moved off the request — the button writes a job and returns in
 * milliseconds, and a worker takes four to six minutes (D118). That makes this
 * panel the *only* thing standing between the client and a screen that looks
 * like the press did nothing.
 *
 * ============================================================================
 * Polling, and why it is a refresh rather than a fetch
 * ============================================================================
 *
 * `router.refresh()` re-runs the server render, so one poll updates **both**
 * halves of this screen at once: this panel's status and, when the scan lands,
 * the report and the format cards below it. A `fetch` of a job endpoint would
 * have told us the job was done and left the report unfetched, which means a
 * second mechanism and a window in which the two disagree.
 *
 * It stops as soon as the job stops being pending. An interval that outlives
 * its reason is a page that re-renders every ten seconds forever.
 *
 * **Ten seconds, not one.** The thing being waited for takes minutes, so a
 * faster poll buys nothing a reader can perceive and costs a server render
 * plus a database read every time. Ten is frequent enough that the report
 * never feels stale and slow enough to be free.
 *
 * ============================================================================
 * Three endings, and only one of them is red
 * ============================================================================
 *
 * - **Refused** is the spend cap declining, and it renders as *information*.
 *   `18 §6` wants the cap visible precisely so it can be trusted, and styling
 *   a working ceiling as a fault teaches the reader the opposite.
 * - **Failed** is ours, and only once the retries are spent. A failed attempt
 *   with a retry left is still pending — `isJobPending` knows — because
 *   showing an error for a scan that succeeds a minute later is worse than
 *   showing nothing.
 * - **Complete** renders nothing at all. The report is the result and it is
 *   already on the screen below; a banner saying "done" above it would be
 *   telling the reader something the page is already showing them.
 */

/** Long enough to be free, short enough that the report never feels stale. */
const POLL_MS = 10_000

export interface ScanProgressProps {
  /** Null when nothing has ever been queued for this workspace. */
  readonly job: JobSummary | null
  /**
   * The job read failed — which is **not** the same as no scan running.
   *
   * Said out loud because the alternative is dangerous: a failed read
   * rendering as "nothing is running" re-enables the button, the client
   * presses it, and a second scan is billed for one report.
   */
  readonly readFailed: boolean
  /**
   * D210: which stages of the running scan are done, read from the run log,
   * or null when it could not be read. Never estimated.
   */
  readonly stages?: { readonly researched: boolean; readonly ideasWritten: boolean } | null
}

const STEPS = [
  { key: 'research', label: 'Researching your niche', agent: 'Trend Scout' },
  { key: 'ideas', label: 'Writing your video ideas', agent: 'Remake Producer' },
  { key: 'checks', label: 'Checking each idea', agent: 'Compliance' },
] as const

/**
 * Three steps, each ticked only when its agent has logged a finished run
 * (D210). The current one spins; nothing moves on a timer, so there is no bar
 * pretending to be a measurement.
 */
function ScanSteps({ stages }: { readonly stages: NonNullable<ScanProgressProps['stages']> }) {
  const done = [stages.researched, stages.ideasWritten, false]
  const current = done.indexOf(false)
  return (
    <ol
      aria-label="Scan steps"
      className="m-0 flex list-none flex-col gap-2 rounded-lg border border-border px-[18px] py-3 sm:flex-row sm:gap-6"
    >
      {STEPS.map((step, index) => {
        const isDone = done[index] === true
        const isCurrent = index === current
        return (
          <li
            aria-current={isCurrent ? 'step' : undefined}
            className={`flex items-center gap-2 text-label ${isDone || isCurrent ? 'text-text' : 'text-text-muted'}`}
            key={step.key}
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full border ${
                isDone ? 'border-transparent bg-primary text-on-primary' : 'border-border'
              }`}
            >
              {isDone ? (
                <Check aria-hidden="true" className="scan-step-tick size-3.5" strokeWidth={3} />
              ) : isCurrent ? (
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <span className="machine text-caption">{index + 1}</span>
              )}
            </span>
            <span>
              {step.label}
              <span className="ms-1.5 text-caption text-text-muted">· {step.agent}</span>
              <span className="sr-only">{isDone ? ' (done)' : isCurrent ? ' (in progress)' : ''}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function ScanProgress({ job, readFailed, stages = null }: ScanProgressProps) {
  const router = useRouter()
  const isPending = job !== null && isJobPending(job)

  React.useEffect(() => {
    if (!isPending) return

    const timer = setInterval(() => router.refresh(), POLL_MS)
    return () => clearInterval(timer)
  }, [isPending, router])

  if (readFailed) {
    return (
      <AlertBar
        aria-label="Scan status unavailable"
        description="This is about our request, not about your scan. If one is running it is still running; reload in a moment."
        role="region"
        title="We could not check whether a scan is running."
        tone="warning"
      />
    )
  }

  if (job === null) return null

  /*
   * The worker was replaced mid-scan (D135).
   *
   * Before this branch existed, a merge to `main` at 21:53 killed an in-flight
   * scan and the client watched "Scanning your niche…" until 22:07 — fourteen
   * minutes of a 900-second lease expiring, with the screen saying the one thing
   * that was not true. The job is genuinely queued again and the next worker
   * claims it in seconds, so this is a short wait with an explanation rather
   * than a long one without.
   *
   * It sits **above** the generic pending branch because `isJobPending` is true
   * for a restarting job too — it is queued, which is exactly why it recovers on
   * its own.
   */
  if (isRestarting(job)) {
    return (
      <AlertBar
        aria-label="Scan restarting"
        description="We were deploying an update and the worker running your scan was replaced. Your scan went back in the queue and the next worker picks it up within seconds."
        role="status"
        title="Restarting — your scan will resume shortly."
        tone="info"
      />
    )
  }

  if (isPending) {
    return (
      <div className="flex flex-col gap-2">
      <AlertBar
        aria-label="Scan in progress"
        /*
         * "Usually" is carrying real weight. It is what makes a seven-minute
         * scan a slow one rather than a broken one, and it is honest: the two
         * runs we have measured took six minutes and four.
         *
         * No progress bar and no percentage. One model call has no
         * intermediate state to report from, so any bar here would be an
         * animation pretending to be a measurement.
         */
        description={`Usually about ${SCAN_ETA_MINUTES} minutes. The Trend Scout is searching the open web and writing up what it finds — you can leave this page and come back, and this one updates on its own.`}
        role="status"
        title="Scanning your niche…"
        tone="info"
      />
      {/* D210: the steps sit beside the bar, not inside its sentence. */}
      {stages === null ? null : <ScanSteps stages={stages} />}
      </div>
    )
  }

  if (job.outcome === 'refused') {
    return (
      <AlertBar
        aria-label="Scan not run"
        /*
         * The cap's own sentence, not ours. `runNicheScan` wrote the reason it
         * refused, and paraphrasing it here would create a second answer to
         * "why did this not run" that can drift from the ledger's.
         */
        description={
          job.error ??
          'Your agent spend cap for this month is reached. Nothing was spent on this request.'
        }
        role="region"
        title="This scan did not run, and that is the cap working."
        tone="info"
      />
    )
  }

  if (job.status === 'failed') {
    return (
      <AlertBar
        aria-label="Scan failed"
        description={`${job.error ?? 'The scan stopped before it finished.'} Nothing was saved, and you can run it again.`}
        role="region"
        title="The scan did not finish."
        tone="warning"
      />
    )
  }

  // Complete. The report below is the result; a banner would be noise.
  return null
}
