'use client'

import { AiLabel, Card, Disclosure, Eyebrow } from '@mirrorline/ui'
import { useState, type ReactNode } from 'react'

import { depictsCustomerOutcome } from '@/lib/compliance/brand-objective'
import type { SnapshotBrief } from '@/lib/report/snapshot'
import type { FirstVideosData } from '@/lib/report/view-model'

/**
 * "Your first videos — ready to film", with a filter and the full brief.
 *
 * ============================================================================
 * The count is the real count
 * ============================================================================
 *
 * The sample report's section is "Your first 10 shorts". We produce three, and
 * the heading here says three, because padding a list to reach a number is the
 * one thing that would make every other number in the report untrustworthy.
 * Ten remains the product target; it is not a reason to duplicate an idea.
 *
 * What is said instead is what a client actually needs to know: how many
 * complete, distinct, evidence-backed briefs they have, and that the guarantee
 * stands on at least three of them.
 *
 * ============================================================================
 * Its relationship to `trends/first-videos.tsx`, said out loud
 * ============================================================================
 *
 * That component renders the same briefs on the Niche Scan screen, from raw
 * `VideoIdea[]`, with the honest count and the withheld list (D131). **This is
 * a second surface over related data, which is a real duplication risk** — the
 * shape D121 and D131 both fixed was one set of findings rendered twice and
 * disagreeing.
 *
 * They are kept apart for now because they read different things: that one
 * reads what the scan stored, this one reads the validated, deep-frozen
 * snapshot, and only the snapshot carries brief ids, the absent-component list
 * and the §7.1 fields D161 added. The right end state is the studio screen
 * linking to this document rather than re-rendering it, and that is the next
 * change rather than a silent assumption.
 *
 * ============================================================================
 * Filtering, and why it filters by format and nothing else
 * ============================================================================
 *
 * By format name, taken from the briefs themselves. No platform filter and no
 * time window, because we measure neither per brief — D121 removed exactly
 * that kind of control from the Niche Scan screen for being furniture. A
 * filter whose options come from the data can never offer one that matches
 * nothing.
 *
 * ============================================================================
 * `<details>` rather than a toggle
 * ============================================================================
 *
 * The filming notes expand through a native `<details>`: it works before
 * hydration, it is keyboard-operable without us writing any of that, and the
 * print stylesheet can force it open. A JavaScript accordion prints
 * collapsed, which would put a brief on paper with its shot list missing.
 */

const ALL = 'all'

export function ReportBriefs({ data }: { readonly data: FirstVideosData }) {
  const formats = [...new Set(data.briefs.map((brief) => brief.idea.formatName))]
  const [format, setFormat] = useState<string>(ALL)

  const shown =
    format === ALL ? data.briefs : data.briefs.filter((brief) => brief.idea.formatName === format)

  return (
    <section aria-labelledby="briefs-heading" className="space-y-4">
      <header className="space-y-1">
        <Eyebrow>Ready to film</Eyebrow>
        <h2 className="text-title text-text" id="briefs-heading">
          {data.produced === 1 ? 'Your first video' : `Your first ${data.produced} videos`}
        </h2>
        <p className="m-0 text-body text-text-muted">
          {/*
            The word "complete" now comes from the validator rather than from
            the length of the list. It read "3 complete briefs" while three of
            them printed "Still to be filled in on this brief: four-beats"
            underneath, which is the report contradicting itself on the one
            claim the guarantee rests on.
          */}
          {data.complete === data.produced
            ? `${data.produced} complete ${data.produced === 1 ? 'brief' : 'briefs'}`
            : `${data.produced} ${data.produced === 1 ? 'brief' : 'briefs'}, ${data.complete} of them complete`}
          , each built from a format this scan found and each resting on a fact from your own
          profile.{' '}
          {/* RQ-15. The old sentence ended "The guarantee stands on 3 distinct
              formats", beside exactly three briefs — which reads as "and here
              they are". Counting briefs is not the guarantee check: that needs
              distinct *evidence-backed* formats, brand validation and a human
              review, and it is decided at delivery, not here. */}
          The guarantee needs {data.guaranteeRequires} distinct formats whose evidence we can stand
          behind, and it is checked when the report is delivered — not by counting the briefs on
          this page.
        </p>
      </header>

      {formats.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2" data-print-hide>
          <span className="text-meta text-text-muted">Format</span>
          <FilterChip active={format === ALL} label="All" onSelect={() => setFormat(ALL)} />
          {formats.map((name) => (
            <FilterChip
              active={format === name}
              key={name}
              label={name}
              onSelect={() => setFormat(name)}
            />
          ))}
        </div>
      ) : null}

      <ol className="m-0 list-none space-y-4 p-0">
        {/* `data-print-flow` on each brief: a brief is about a page tall with
            its notes expanded, so it must be allowed to break across pages.
            Without it the brief is an unbreakable block that jumps to a fresh
            page and strands the foot of the previous one. */}
        {shown.map((brief, index) => (
          <li data-print-flow key={brief.briefId}>
            <BriefCard brief={brief} position={index + 1} />
          </li>
        ))}
      </ol>
    </section>
  )
}

function FilterChip({
  active,
  label,
  onSelect,
}: {
  readonly active: boolean
  readonly label: string
  readonly onSelect: () => void
}) {
  return (
    <button
      aria-pressed={active}
      className={
        active
          ? 'rounded-full border border-ink bg-ink px-3 py-1.5 text-meta text-on-ink'
          : 'rounded-full border border-border bg-surface px-3 py-1.5 text-meta text-text-muted'
      }
      onClick={onSelect}
      type="button"
    >
      {label}
    </button>
  )
}

/**
 * One brief, with every §7.1 component it carries.
 *
 * Absent components are left out rather than drawn as an empty row. A brief
 * written before a field existed has nulls in it, and a labelled blank reads
 * as "we had nothing to say about your objective" rather than as "this brief
 * predates the field". The absent list is named once, at the bottom, in the
 * client's words.
 */
function BriefCard({
  brief,
  position,
}: {
  readonly brief: SnapshotBrief
  readonly position: number
}) {
  const { idea } = brief

  return (
    <Card as="article" className="space-y-4">
      <header className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 text-subtitle text-text">
            <span className="machine me-2 text-text-muted">{position}</span>
            {idea.title}
          </h3>
          <span className="shrink-0 rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
            {idea.formatName}
          </span>
        </div>
        <p className="m-0 text-body text-text">
          <span className="text-meta text-text-muted">Hook · </span>
          {idea.hook}
        </p>
      </header>

      {/*
        The storyboard is decoration and the words are the brief, so the frames
        are print-hidden and the beats are listed underneath — the same split
        `niche-report-panel.tsx` made, for its reason: on paper the frames are
        four filled near-black rectangles per brief, a page of toner spent on
        something the reader already has in words.
      */}
      {/*
        The storyboard frames are removed from the report (not merely
        print-hidden). They draw one near-black 9:16 rectangle per beat with
        the beat label on it and no image, because we have no imagery for a
        brief and are not permitted to fetch or generate any. On screen that is
        four empty boxes above the words they label; the beats underneath are
        the actual content. An empty panel is worse than no panel.
      */}
      {/*
        RQ-07. The hook is printed in the header *and* is almost always the
        first beat verbatim, so a reader met the same sentence twice before
        reaching anything new. The beat is dropped rather than the header line:
        the header is where a skimming reader looks, and the beat list reads
        correctly starting at the setup.

        Compared on trimmed text rather than on the label alone, because a
        brief whose opening beat genuinely says something different is not a
        duplicate and must keep it.
      */}
      <ol className="m-0 list-none space-y-2 p-0">
        {idea.beats
          .filter((beat, index) => !(index === 0 && beat.text.trim() === idea.hook.trim()))
          .map((beat, index) => (
            <li key={`${beat.label}-${index}`}>
              <span className="text-meta text-text-muted">{beat.label} · </span>
              <span className="text-body text-text">{beat.text}</span>
            </li>
          ))}
      </ol>

      <dl className="m-0 space-y-3">
        {idea.objective === null ? null : (
          <>
            <Field label="What it is for">{idea.objective.goal}</Field>
            <Field label="Who it is for">{idea.objective.audience}</Field>
          </>
        )}
        <Field label="The fact it rests on">{idea.fact}</Field>
        {/*
          RQ-09. Two different things were both called "call to action": the
          line the presenter says on camera, which is a beat above, and the
          business action the video exists to produce. Labelling this one
          "Where it should lead" separates them without inventing a field —
          the spoken line keeps the beat's own label.
        */}
        {idea.clientFacts === null ? null : (
          <Field label="Where it should lead">{idea.clientFacts.cta}</Field>
        )}
      </dl>

      {/*
        The shared `Disclosure`, which is still a native `<details>` — the
        print rules in `globals.css` are selectors on
        `[data-print-region] details`, and this brief is inside that region.
        What changed is the chevron: there was a UA triangle here, inherited
        rather than chosen, and it is the one disclosure a customer meets in
        the document we charge for.

        `defaultOpen` is absent, so it renders closed and the browser owns the
        state from then on. Nothing here re-renders, so there is nothing to
        control.
      */}
      <Disclosure
        className="rounded-md border-border bg-surface-subtle"
        summaryClassName="px-4 py-3"
        title="Filming notes, shot list and evidence"
        titleClassName="text-meta font-medium text-text"
      >
        <div className="space-y-3 px-4 pb-4">
          <FilmingNotes brief={brief} />
        </div>
      </Disclosure>
    </Card>
  )
}

function FilmingNotes({ brief }: { readonly brief: SnapshotBrief }) {
  const { idea } = brief
  const evidence = idea.evidence ?? []

  return (
    <>
      <div>
        <Eyebrow>What to film</Eyebrow>
        <ul className="m-0 mt-1 list-disc space-y-1 ps-5 text-body text-text">
          {idea.footage.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      {idea.creativeDirection === null ? null : (
        // `break-inside-avoid` so the heading cannot be the last line on a
        // page. These blocks are short — a label, four fields — and the
        // printed V3 stranded "HOW TO CUT IT" at a page foot twice with its
        // `<dl>` overleaf. Keeping each block whole is both the fix and the
        // cheaper typesetting: nothing here is long enough to need splitting.
        <div className="break-inside-avoid">
          <Eyebrow>How to cut it</Eyebrow>
          <dl className="m-0 mt-1 space-y-2">
            <Field label="Length">About {idea.creativeDirection.targetSeconds} seconds</Field>
            <Field label="Pacing">{idea.creativeDirection.pacing}</Field>
            <Field label="Captions">{idea.creativeDirection.captionStyle}</Field>
            <Field label="Tone">{idea.creativeDirection.brandTone}</Field>
            {idea.creativeDirection.bRoll === null ? null : (
              <BRollField bRoll={idea.creativeDirection.bRoll} />
            )}
          </dl>
        </div>
      )}

      {idea.restrictions === null ? null : (
        <div>
          <Eyebrow>What this brief rules out</Eyebrow>
          <dl className="m-0 mt-1 space-y-2">
            {idea.restrictions.avoid.length === 0 ? null : (
              <Field label="Never recommend">{idea.restrictions.avoid.join(' · ')}</Field>
            )}
            <Field label="Consent">{idea.restrictions.consent}</Field>
            <Field label="AI disclosure">{idea.restrictions.aiDisclosure}</Field>
          </dl>
        </div>
      )}

      {evidence.length === 0 ? null : (
        <div>
          <Eyebrow>Why this format, and where it came from</Eyebrow>
          <ul className="m-0 mt-1 list-none space-y-2 p-0">
            {evidence.map((entry) => (
              <li className="text-meta text-text-muted" key={entry.sourceRef}>
                <p className="m-0 text-body text-text">{entry.relevance}</p>
                {/* A link out and nothing else — no thumbnail, no embed. We
                    hold the pointer, never the work (non-negotiable 1, D115). */}
                {/* RQ-13. `data-href-shown` tells the print stylesheet not to
                    append the address: the link text already *is* the address,
                    and the rule that exists so a printed report keeps its
                    sources was printing every one of them twice. */}
                <a
                  data-href-shown
                  href={entry.sourceRef}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  {entry.sourceRef}
                </a>
                {entry.limitations === null ? null : (
                  <p className="m-0">What it does not establish: {entry.limitations}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {brief.absent.length === 0 ? null : (
        <p className="m-0 text-meta text-text-muted">
          Still to be filled in on this brief: {brief.absent.join(', ')}.
        </p>
      )}
    </>
  )
}

/**
 * The optional B-roll line, and the one instruction that belongs beside it.
 *
 * ============================================================================
 * V31-1: the two instructions could not both be followed
 * ============================================================================
 *
 * This field used to render **both** of these, side by side:
 *
 * - `Label it if generated` — non-negotiable 4's disclosure affordance.
 * - "A result, a testimonial or a before-and-after must be filmed for real.
 *   These may never be generated, labelled or not."
 *
 * The first says *you may generate this provided you label it*. The second says
 * *you may never generate this*. On a B-roll line proposing a before-and-after
 * — which is exactly the line the demonstration brief carries — they
 * contradict, and the permissive one is the one a reader acts on, because it
 * is the one that offers them something.
 *
 * The prohibition was added beside the label rather than instead of it. That
 * was the defect. The owner's ruling is that a customer outcome is authentic or
 * omitted, so the generate-and-label option does not exist for one and must not
 * be offered.
 *
 * So exactly one instruction renders, chosen by what the line depicts:
 *
 * - **Depicts an outcome** → the prohibition, alone. No AI label, because
 *   there is no version of this shot we would accept generated, and a label
 *   beside a prohibition reads as a way to satisfy it.
 * - **Depicts anything else** → the AI label, alone. An establishing shot or a
 *   background plate is ordinary work, and disclosure genuinely is the right
 *   instrument for it.
 *
 * `depictsCustomerOutcome` is `brand-objective.ts`'s own predicate rather than
 * a second regular expression here, so this hint and the
 * `fabricated-outcome-scene` rule that enforces it cannot disagree about what
 * an outcome is.
 */
function BRollField({ bRoll }: { readonly bRoll: string }) {
  const isOutcome = depictsCustomerOutcome(bRoll)

  return (
    <Field label="Optional B-roll">
      {bRoll}
      {isOutcome ? (
        <span className="ms-2 text-caption text-text-muted">
          Film this for real. A result, a testimonial or a before-and-after may never be generated
          — a label does not make an invented outcome publishable, so it is authentic or it is cut.
        </span>
      ) : (
        /* Non-negotiable 4. A suggestion that could be generated is labelled
           where it is suggested, not in a footnote. */
        <AiLabel className="ms-2">Label it if generated</AiLabel>
      )}
    </Field>
  )
}

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div>
      <dt className="text-meta text-text-muted">{label}</dt>
      <dd className="m-0 text-body text-text">{children}</dd>
    </div>
  )
}
