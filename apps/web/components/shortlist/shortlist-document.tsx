import { Card, Eyebrow } from '@mirrorline/ui'

import { SampleDataLabel } from '@/components/marketing/primitives'
import {
  REPORT_CREDIT_USD,
  REPORT_TIER,
  pilotBalanceAfterReportCredit,
} from '@/components/marketing/pricing-tiers'
import { shortfallNote, type Shortlist } from '@/lib/shortlist/shortlist'
import { formatReportDate } from '@/lib/workspace/timezone'

/**
 * The Niche Shortlist, as a client reads it (D179).
 *
 * One page, in four parts: the formats with the post that proves each one,
 * our pick, a sample recipe, and what the $79 report adds. It renders
 * `shortlistFromFindings` and decides nothing — every rule about what may
 * appear lives there, and is tested there.
 *
 * The upsell is a list of the report's real contents, read from the price
 * list. No blurred "preview", no countdown: the honest reason not to wait is
 * the observation date at the top, because the posts it cites will age.
 */
export function ShortlistDocument({
  shortlist,
  headingLevel = 'h2',
}: {
  readonly shortlist: Shortlist
  /** `h2` inside a marketing page that already has its `h1`. */
  readonly headingLevel?: 'h1' | 'h2'
}) {
  const Heading = headingLevel
  const shortfall = shortfallNote(shortlist)
  const observed =
    shortlist.observedThrough === null ? null : formatReportDate(shortlist.observedThrough, null)

  return (
    <article className="flex flex-col gap-8 rounded-xl border border-border bg-surface p-6 sm:p-10">
      {shortlist.isSample ? <SampleDataLabel className="self-start" /> : null}

      <header className="flex flex-col gap-2">
        <Eyebrow>Niche Shortlist</Eyebrow>
        <Heading className="m-0 font-serif text-headline text-text">
          Made for {shortlist.preparedFor}
        </Heading>
        <p className="m-0 text-meta text-text-muted">
          {observed === null
            ? 'Based on the public posts linked below.'
            : `Based on public posts observed through ${observed}. Formats move, so this list ages.`}
        </p>
      </header>

      <section className="flex flex-col gap-3" aria-label="What is growing">
        <h3 className="m-0 font-heading text-title text-text">What is growing in your niche</h3>
        {shortfall === null ? null : <p className="m-0 text-meta text-text-muted">{shortfall}</p>}
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {shortlist.formats.map((format, index) => (
            <li key={format.name}>
              <Card className="flex flex-col gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="machine text-mono text-text-muted">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h4 className="m-0 font-heading text-subtitle text-text">{format.name}</h4>
                </div>
                <p className="m-0 text-meta text-text">{format.whyRising}</p>
                <p className="m-0 text-caption text-text-muted">
                  Proof:{' '}
                  <a
                    href={format.evidence.url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="underline underline-offset-2"
                  >
                    a public {platformName(format.evidence.platform)} post
                  </a>
                  {format.evidence.postedAt === null
                    ? null
                    : `, posted ${formatReportDate(format.evidence.postedAt, null) ?? format.evidence.postedAt}`}
                  {shortlist.isSample ? ` · ${format.evidence.sourceNote}` : null}
                </p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {shortlist.pick === null ? null : (
        <section
          className="flex flex-col gap-2 rounded-lg border border-gold bg-surface-subtle p-5"
          aria-label="Our pick"
        >
          <h3 className="m-0 font-heading text-title text-text">
            Start with: {shortlist.pick.formatName}
          </h3>
          <p className="m-0 text-meta text-text-muted">{shortlist.pick.why}</p>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-label="A sample recipe">
        <div className="flex flex-col gap-1">
          <h3 className="m-0 font-heading text-title text-text">
            What a recipe looks like: {shortlist.sampleRecipe.name}
          </h3>
          <p className="m-0 text-meta text-text-muted">
            A sample, not one of your formats — so you can see the shape before you buy the briefs.
          </p>
        </div>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {shortlist.sampleRecipe.beats.map((beat, index) => (
            <li
              key={beat}
              className="flex items-baseline gap-3 border-b border-border pb-2 last:border-b-0 last:pb-0"
            >
              <span className="machine shrink-0 text-mono text-text-muted">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-meta text-text">{beat}</span>
            </li>
          ))}
        </ol>
        <p className="m-0 text-meta text-text-muted">{shortlist.sampleRecipe.why}</p>
      </section>

      <section
        className="flex flex-col gap-3 rounded-lg bg-surface-subtle p-5"
        aria-label="What the report adds"
      >
        <h3 className="m-0 font-heading text-title text-text">
          Your {REPORT_TIER.price} report turns this into what you film
        </h3>
        <ul className="m-0 flex list-disc flex-col gap-1.5 ps-5">
          {REPORT_TIER.includes.map((item) => (
            <li key={item} className="text-meta text-text">
              {item}
            </li>
          ))}
        </ul>
        <p className="m-0 text-meta text-text-muted">
          The <span className="machine">${REPORT_CREDIT_USD}</span> is credited once if you go on to
          a pilot, which leaves <span className="machine">${pilotBalanceAfterReportCredit()}</span>{' '}
          to pay.
        </p>
      </section>
    </article>
  )
}

function platformName(platform: string): string {
  const names: Record<string, string> = {
    tiktok: 'TikTok',
    instagram: 'Instagram',
    youtube: 'YouTube',
  }
  return names[platform] ?? platform
}
