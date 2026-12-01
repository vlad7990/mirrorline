'use client'

import { AlertBar, Button, Card, Eyebrow, StatusChip, Textarea, type Status } from '@mirrorline/ui'
import * as React from 'react'

import type { ReviewDecision } from '@/lib/compliance/brand-review'
import type { ReviewActionResult } from '@/lib/report/review-result'
import type { BriefReviewState, ReviewState } from '@/lib/report/review-state'

/**
 * `needsHumanReview` finally has a screen (D168).
 *
 * ============================================================================
 * Why this exists at all
 * ============================================================================
 *
 * D165 computed the flag and nothing rendered it. The first supervised clients
 * are reviewed by hand, so the supervision requirement was resting on a boolean
 * with no consumer — and a flag nobody reads is a flag that can be wrong
 * without anybody noticing. `04 §4`'s rule, which `draft-decisions.tsx` already
 * states: a gate whose failures are invisible is indistinguishable from a gate
 * that never fires.
 *
 * ============================================================================
 * The reviewer sees the text that was judged, not a nicer version of it
 * ============================================================================
 *
 * `briefText` is `briefAsText(idea)` — the exact labelled passages the assessor
 * was sent. Every quote below is copied from that text, so a reviewer checking
 * a quote is checking it against the bytes that were sent rather than against a
 * second presentation which might differ in a detail. A prettier rendering here
 * would be the version where a quote mysteriously fails to appear.
 *
 * ============================================================================
 * Nothing on this screen can improve a verdict
 * ============================================================================
 *
 * Worth being blunt about, because a panel with an "Accept" button looks like
 * the place a verdict gets overridden. It is not. A recorded decision is an
 * audit record: `record_brand_review` writes a row, and no column it writes
 * feeds `CheckVerdict`, `snapshot.guarantee` or `isPublishable`. A brief whose
 * assessment is `uncertain` is still `uncertain` after a person accepts it.
 *
 * The only way a verdict improves is a better assessment of a better brief.
 * Anything else is the bypass the directive forbids, and the one the
 * predecessor project's gate died of.
 *
 * ============================================================================
 * The actions arrive as props
 * ============================================================================
 *
 * Not imported, for the reason `draft-decisions.tsx` gives: `server-only.test`
 * walks the static import graph, so a `'use client'` module importing a server
 * action pulls that action's whole chain into the sweep. `review-result.ts`
 * imports nothing at all, which is what makes the result *type* safe here.
 */

/** Which chip a state wears, and the word it says. */
const CHIP: Readonly<Record<ReviewState, { readonly tone: Status; readonly label: string }>> = {
  // Not `blocked`: nothing is wrong with an unchecked brief, it has simply not
  // been checked. Amber is the honest colour for "a person has to act".
  unvalidated: { tone: 'needs-review', label: 'Not checked' },
  stale: { tone: 'needs-review', label: 'Needs checking again' },
  'needs-review': { tone: 'needs-review', label: 'Needs review' },
  settled: { tone: 'passed', label: 'Settled' },
}

const DECISIONS: readonly { readonly value: ReviewDecision; readonly label: string }[] = [
  { value: 'approved', label: 'Accept' },
  { value: 'revision-requested', label: 'Ask for a rewrite' },
  { value: 'rejected', label: 'Reject' },
]

export interface SubmitReview {
  readonly reportId: string
  readonly briefRevision: string
  readonly brandRevision: string
  readonly policyVersion: string
  readonly decision: ReviewDecision
  readonly rationale: string
}

export interface BriefReviewProps {
  readonly reportId: string
  readonly states: readonly BriefReviewState[]
  /**
   * The business in its own words — the requirements the assessor was given.
   *
   * Null when the profile holds no method, no boundaries and no services, which
   * is the `brand-data-missing` case: there is nothing to check a brief
   * against, and saying so is more use to a reviewer than an empty panel.
   */
  readonly requirements: string | null
  readonly onValidate: (reportId: string) => Promise<ReviewActionResult>
  readonly onReview: (input: SubmitReview) => Promise<ReviewActionResult>
}

export function BriefReview({
  reportId,
  states,
  requirements,
  onValidate,
  onReview,
}: BriefReviewProps) {
  const [result, setResult] = React.useState<ReviewActionResult | null>(null)
  const [isPending, startTransition] = React.useTransition()

  if (states.length === 0) return null

  const waiting = states.filter((state) => state.state === 'needs-review').length
  const unchecked = states.filter(
    (state) => state.state === 'unvalidated' || state.state === 'stale',
  ).length

  const validate = () => {
    startTransition(async () => {
      setResult(await onValidate(reportId))
    })
  }

  return (
    <Card aria-labelledby="review-heading" as="section" className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Compliance · brand check</Eyebrow>
        {waiting > 0 ? (
          <StatusChip status="needs-review">Needs review · {waiting}</StatusChip>
        ) : null}
      </div>

      <h2 className="m-0 text-title text-text" id="review-heading">
        What a person still has to read
      </h2>

      <p className="m-0 text-caption text-text-muted">
        Every brief in this report, with what the brand check said about it. Accepting a brief
        records that you read it — it does not change the check&rsquo;s verdict, and nothing here
        can make a brief qualify that did not.
      </p>

      {requirements === null ? (
        <AlertBar
          aria-label="No brand profile"
          description="Add your method, what you do not recommend, and what you offer, and the check has something to measure a brief against."
          role="region"
          title="There is nothing to check these briefs against yet."
          tone="warning"
        />
      ) : (
        <details className="rounded-md border border-border-subtle p-3">
          <summary className="cursor-pointer text-caption text-text-muted">
            Your words, as the check was given them
          </summary>
          <pre className="m-0 mt-3 whitespace-pre-wrap text-caption text-text">{requirements}</pre>
        </details>
      )}

      {unchecked > 0 ? (
        <div className="flex flex-col gap-2 rounded-md border border-border-subtle p-3">
          <p className="m-0 text-caption text-text-muted">
            {unchecked} of {states.length} briefs need checking.{' '}
            {/* The cost is stated before the button rather than after it. A paid
                action behind an unlabelled button is how a bill becomes a
                surprise. */}
            Running the check costs money — one short model call per brief, and only for the briefs
            that need it.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className="press"
              disabled={isPending}
              onClick={validate}
              size="md"
              variant="primary"
            >
              {isPending ? 'Checking…' : `Check ${unchecked === 1 ? 'it' : 'them'}`}
            </Button>
            {/* What the server said, which outranks everything above it. */}
            {result === null ? null : (
              <p className="m-0 text-caption text-text-muted">{result.message}</p>
            )}
          </div>
        </div>
      ) : null}

      <ul className="m-0 flex list-none flex-col gap-5 p-0">
        {states.map((state) => (
          <BriefRow key={state.briefId} onReview={onReview} reportId={reportId} state={state} />
        ))}
      </ul>
    </Card>
  )
}

interface BriefRowProps {
  readonly reportId: string
  readonly state: BriefReviewState
  readonly onReview: BriefReviewProps['onReview']
}

function BriefRow({ reportId, state, onReview }: BriefRowProps) {
  const [rationale, setRationale] = React.useState('')
  const [result, setResult] = React.useState<ReviewActionResult | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const chip = CHIP[state.state]
  const assessment = state.result?.assessment ?? null
  const rationaleId = `rationale-${state.briefId}`
  const hasReason = rationale.trim() !== ''

  const decide = (decision: ReviewDecision) => {
    startTransition(async () => {
      setResult(
        await onReview({
          reportId,
          briefRevision: state.revision.briefRevision,
          brandRevision: state.revision.brandRevision,
          policyVersion: state.revision.policyVersion,
          decision,
          rationale,
        }),
      )
    })
  }

  return (
    <li className="flex flex-col gap-3 border-t border-border-subtle pt-5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-body font-medium text-text">{state.title}</p>
        <StatusChip status={chip.tone}>{chip.label}</StatusChip>
      </div>

      {state.reason === null ? null : (
        <p className="m-0 text-caption text-text-muted">{state.reason}</p>
      )}

      {/* The typed failures, not a paraphrase of them. A reviewer comparing this
          screen with a log should find the same words in both. */}
      {state.failures.length === 0 ? null : (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {state.failures.map((failure) => (
            <li
              className="rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft"
              key={failure}
            >
              <span className="machine">{failure}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Our own rules, checked without the model — so they apply even to a
          brief nothing was ever paid for. */}
      {state.result && state.result.violations.length > 0 ? (
        <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-caption text-text-muted">
          {state.result.violations.map((violation, index) => (
            <li key={`${violation.code}-${index}`}>
              <span className="machine">{violation.code}</span> · {violation.where} —{' '}
              {violation.why}
              {/* The matched text, so the finding carries its own evidence
                  rather than asking the reviewer to go and look for it. */}
              <blockquote className="m-0 mt-1 border-s-2 border-border ps-3 text-text">
                {violation.quote}
              </blockquote>
            </li>
          ))}
        </ul>
      ) : null}

      {assessment === null ? null : (
        <div className="flex flex-col gap-3 rounded-md bg-surface-subtle p-3">
          <p className="m-0 text-caption text-text-muted">
            <span className="machine">{assessment.outcome}</span> ·{' '}
            <span className="machine">{assessment.confidence}</span> confidence
          </p>
          <p className="m-0 text-caption text-text">{assessment.rationale}</p>

          {assessment.stances.length === 0 ? null : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {assessment.stances.map((stance, index) => (
                <li className="flex flex-col gap-0.5" key={`${stance.term}-${index}`}>
                  <span className="text-caption text-text-muted">
                    <span className="machine">{stance.term}</span> —{' '}
                    <span className="machine">{stance.stance}</span>
                  </span>
                  {/* The quote is the only cheap proof that the thing judged is
                      the thing we sent. Shown, never summarised. */}
                  <blockquote className="m-0 border-s-2 border-border ps-3 text-caption text-text">
                    {stance.quote}
                  </blockquote>
                  <span className="text-caption text-text-muted">{stance.reasoning}</span>
                </li>
              ))}
            </ul>
          )}

          {assessment.concerns.length === 0 ? null : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {assessment.concerns.map((concern, index) => (
                <li className="flex flex-col gap-0.5" key={`${concern.where}-${index}`}>
                  <span className="text-caption text-text-muted">{concern.where}</span>
                  <blockquote className="m-0 border-s-2 border-border ps-3 text-caption text-text">
                    {concern.quote}
                  </blockquote>
                  <span className="text-caption text-text-muted">{concern.concern}</span>
                </li>
              ))}
            </ul>
          )}

          {assessment.evidence.length === 0 ? null : (
            <details>
              <summary className="cursor-pointer text-caption text-text-muted">
                The passages it read ({assessment.evidence.length})
              </summary>
              <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
                {assessment.evidence.map((passage, index) => (
                  <li
                    className="border-s-2 border-border ps-3 text-caption text-text"
                    key={`${passage.slice(0, 24)}-${index}`}
                  >
                    {passage}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <details className="rounded-md border border-border-subtle p-3">
        <summary className="cursor-pointer text-caption text-text-muted">
          The brief, exactly as the check read it
        </summary>
        <pre className="m-0 mt-3 whitespace-pre-wrap text-caption text-text">{state.briefText}</pre>
      </details>

      {state.review === null ? null : (
        <p className="m-0 text-caption text-text-muted">
          Decided <time dateTime={state.review.reviewedAt}>{state.review.reviewedAt}</time> ·{' '}
          <span className="machine">{state.review.decision}</span> · {state.review.rationale}
        </p>
      )}

      {state.state === 'needs-review' ? (
        <div className="flex flex-col gap-2">
          <label className="text-caption text-text-muted" htmlFor={rationaleId}>
            Why — in your own words. Recorded with your name and the time, against this exact
            version of the brief.
          </label>
          <Textarea
            id={rationaleId}
            onChange={(event) => setRationale(event.target.value)}
            rows={3}
            value={rationale}
          />
          <div className="flex flex-wrap items-center gap-3">
            {DECISIONS.map((decision) => (
              <Button
                className="press"
                disabled={isPending || !hasReason}
                key={decision.value}
                onClick={() => decide(decision.value)}
                size="md"
                variant={decision.value === 'approved' ? 'primary' : 'secondary'}
              >
                {decision.label}
              </Button>
            ))}
            {/* Advisory only. The refusal that counts comes back from
                `record_brand_review` and is rendered verbatim. */}
            {hasReason ? null : (
              <p className="m-0 text-caption text-text-muted">A review needs a reason first.</p>
            )}
            {result === null ? null : (
              <p className="m-0 text-caption text-text-muted">{result.message}</p>
            )}
          </div>
        </div>
      ) : null}
    </li>
  )
}
