import { Button, Card, PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'
import Link from 'next/link'

import { GoalProgress } from '@/components/kpi/goal-progress'
import { SAMPLE_GOAL, SAMPLE_KPIS, type LedgerWeek } from '@/components/kpi/sample-dashboard'
import { BestTimesCard, HookRankingCard } from '@/components/results/insights-cards'
import { ResultsNav } from '@/components/results/results-nav'
import { TopPostsCard } from '@/components/results/top-posts-card'
import { AccountsBoard } from '@/components/studio/accounts-board'
import { AlertsBoard } from '@/components/studio/alerts-board'
import { FormatLeaderboard, FunnelBoard } from '@/components/studio/funnel-board'
import { GoalsBoard } from '@/components/studio/goals-board'
import { InsightBoard } from '@/components/studio/insight-board'
import { KpiGrid } from '@/components/studio/kpi-grid'
import { LedgerBoard } from '@/components/studio/ledger-board'
import { ONBOARDING } from '@/lib/routes'
import { type KpiAlert } from '@/lib/studio/insights'
import { type ResultsTabSlug, parseResultsTab, resultsTab } from '@/lib/studio/results-tabs'
import { readLedgerWeeks, readRaisedAlerts } from '@/lib/workspace/read-results'
import { readGoalCascade } from '@/lib/workspace/read-goal-cascade'
import { GoalCard } from '@/components/home/home-cards'
import {
  LockedTab,
  LockedTiers,
  MetricGroup,
  RangeTabs,
} from '@/components/results/live-results'
import {
  LOCKED_TIERS,
  operationsCards,
  parseRange,
  productionCards,
  qualityCards,
  type RangeDays,
} from '@/lib/results/metrics'
import { readIsLive } from '@/lib/results/read-live'
import { readResultsMetrics } from '@/lib/results/read-metrics'
import { readWeeklyNote } from '@/lib/results/read-weekly-note'
import { NicheContext } from '@/components/results/niche-context'
import { WeeklyNoteCard } from '@/components/results/weekly-note-card'
import { PrintButton } from '@/components/studio/print-button'
import { planFromPatterns } from '@/lib/calendar/plan'
import { readLatestNicheReport } from '@/lib/workspace/read-niche-report'
import { readShellFacts } from '@/lib/workspace/read-shell'
import { SampleDataLabel } from '@/components/marketing/primitives'
import { BOTH_PRIVATE_UNTIL_APPROVED } from '@/lib/copy/platform-limits'

/**
 * S7 · Results — rebuilt as 15 §5's seven tabs.
 *
 * The tabs are links, not a widget: the reasoning, and the accessibility
 * argument that settled it, is in `lib/studio/results-tabs.ts`. The practical
 * effect here is that this page is a plain server component with a switch —
 * one tab's panel is in the DOM, the other six are not, and `?tab=` is both
 * the deep link and the thing the axe sweep walks.
 *
 * The heading is the tab's own, so every one of the seven URLs has a single
 * <h1> that says where you are.
 */

export const metadata: Metadata = {
  title: 'Results',
  description: 'Where this account stands against the goal it picked, and what we changed.',
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const slug = parseResultsTab(params.tab)
  const tab = resultsTab(slug)
  const range = parseRange(Array.isArray(params.range) ? params.range[0] : params.range)

  // D215: a real account never sees sample numbers. Only an account with
  // nothing at all keeps the labelled sample.
  const live = await readIsLive()
  if (live) {
    return (
      <div className="flex min-w-0 flex-col gap-[22px]" data-print-region>
        <PageHeader
          eyebrow={`Performance Analyst agent · last ${range} days`}
          title={tab.label}
          description={tab.description}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ResultsNav current={slug} />
          {/* D215: any tab prints or saves as a PDF, to send to someone. */}
          <span data-print-hide>
            <PrintButton />
          </span>
        </div>
        <LivePanel connected={(await readShellFacts()).connections?.connected ?? 0} range={range} slug={slug} />
      </div>
    )
  }

  /**
   * Read for the two tabs that have real rows behind them (B2.4), and only
   * those: the Ledger and the Overview's alert bar.
   *
   * Fetched here rather than inside the boards because both are client
   * components with a sample-data default — which is exactly the D110 trap,
   * one screen along. Passing a value explicitly is what stops a real client's
   * Results screen rendering the demo workspace's ledger.
   *
   * The other five tabs still render fixtures. They read `metric_snapshots`,
   * which stays empty until B6 ingests, so converting them now would mean
   * choosing between sample figures and a screen of nothing — and that choice
   * belongs with the data that makes it answerable.
   */
  const [ledger, alerts] = await Promise.all([
    slug === 'ledger' ? readLedgerWeeks() : Promise.resolve(null),
    slug === 'overview' ? readRaisedAlerts() : Promise.resolve(null),
  ])

  return (
    <div className="flex min-w-0 flex-col gap-[22px]">
      <PageHeader
        eyebrow="Performance Analyst agent · last 7 days"
        title={tab.label}
        description={tab.description}
      />

      <ResultsNav current={slug} />

      {/* D215: only an account with nothing at all reaches this branch, and
          everything below it is the sample. 15 §8: it says so. */}
      <p className="m-0 flex flex-wrap items-center gap-2 text-meta text-text-muted">
        <SampleDataLabel />
        What Results looks like once your accounts are connected and posting. None of these
        numbers are yours.
      </p>

      <Panel slug={slug} ledger={ledger} alerts={alerts} />
    </div>
  )
}

/**
 * The goals tab, read from the workspace like the Goals screen is.
 *
 * `GoalsBoard` defaults to `SAMPLE_CASCADE` when given no cascade, which is
 * right for the marketing site and wrong here: this tab would have gone on
 * rendering the demo workspace's goal, unlabelled, to a signed-in client. Its
 * own async component so the switch below can stay synchronous.
 */
async function GoalsTab() {
  const cascade = await readGoalCascade()

  if (cascade === null) {
    return (
      <Card as="section" aria-labelledby="results-no-goal" className="flex flex-col gap-3">
        <h2 id="results-no-goal" className="m-0 font-heading text-title text-text">
          Your goal is not set yet
        </h2>
        <p className="m-0 text-body text-text-muted">
          Finish onboarding and the Performance Analyst proposes the objectives and key results
          this tab reports against.
        </p>
        <div>
          <Button asChild variant="primary">
            <Link href={ONBOARDING}>Finish setting up</Link>
          </Button>
        </div>
      </Card>
    )
  }

  return <GoalsBoard cascade={cascade} />
}

function Panel({
  slug,
  ledger,
  alerts,
}: {
  slug: ResultsTabSlug
  /** Null when the read failed, or when this tab did not ask for it. */
  ledger: readonly LedgerWeek[] | null
  alerts: readonly KpiAlert[] | null
}) {
  switch (slug) {
    case 'funnel':
      return <FunnelBoard />

    case 'content':
      return (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-5">
            <TopPostsCard />
            <FormatLeaderboard />
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <HookRankingCard />
            <BestTimesCard />
          </div>
        </div>
      )

    case 'accounts':
      return <AccountsBoard animateValues />

    case 'goals':
      return <GoalsTab />

    case 'ledger':
      return ledger === null ? <CouldNotRead what="your ledger" /> : <LedgerBoard rows={ledger} />

    case 'insights':
      return <InsightBoard />

    case 'overview':
    default:
      return <Overview alerts={alerts} />
  }
}

/**
 * The read failed, which is a different thing from there being nothing.
 *
 * Says so rather than rendering an empty board: "no weeks yet" would be a
 * claim about the client's account made on the strength of our own error.
 * The same split `readSocialAccounts` draws between null and `[]`.
 */
function CouldNotRead({ what }: { what: string }) {
  return (
    <Card className="flex flex-col gap-2">
      <span className="text-subtitle font-semibold">We could not read {what}</span>
      <p className="m-0 text-caption text-text-muted">
        Nothing is lost — this is a read, and your results are unchanged. Reload the page, and tell
        us if it keeps happening.
      </p>
    </Card>
  )
}

/**
 * 15 §5 tab 1: the goal bar, the KPI cards with target, trend and sparkline,
 * and anything off track.
 *
 * Alerts come first. They are the only thing on this screen that is asking
 * the reader to do something, and a dashboard that buries its one action
 * under four rows of green numbers has chosen to look good over to be useful.
 */
function Overview({ alerts }: { alerts: readonly KpiAlert[] | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {/* `null` is a failed read and `[]` is a quiet week; both render no bar,
          because an alert bar is for something that needs doing and neither
          case is. The board returns null for an empty list already. */}
      <AlertsBoard alerts={alerts ?? []} />
      {/* Directly under the page's h1, so the bar's own heading is an h2. */}
      <GoalProgress {...SAMPLE_GOAL} headingLevel={2} />
      {/* 17 §2: the numbers tick on arrival. The seven tabs are seven routes,
          so "arrival" is a navigation and the tick says these figures belong
          to the tab you just opened. `/app/home` does not do this — see
          `KpiCardProps.animateValue`. */}
      <KpiGrid kpis={SAMPLE_KPIS} columns={4} animateValues />

      <Link
        href="/app/agents"
        className="self-start text-label text-primary underline underline-offset-4 dark:text-accent"
      >
        See how the agents used these results
      </Link>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* D215 · A real account's Results                                            */
/* -------------------------------------------------------------------------- */

async function LivePanel({
  slug,
  range,
  connected,
}: {
  readonly slug: ResultsTabSlug
  readonly range: RangeDays
  readonly connected: number
}) {
  const none = connected > 0 ? 'We have no measurements from your accounts yet.' : 'No account is connected yet.'
  switch (slug) {
    case 'goals':
      return <GoalsTab />

    case 'ledger': {
      const ledger = await readLedgerWeeks()
      return ledger === null ? <CouldNotRead what="your ledger" /> : <LedgerBoard rows={ledger} />
    }

    case 'funnel':
      return (
        <LockedTab
          body={`The funnel follows a viewer from your post to a sale, so it starts with views from your accounts' insights. ${none} We will not draw a funnel from guesses.`}
          connected={connected}
          shows={[
            'Views → profile visits → link clicks → leads → bookings or sales',
            'The conversion rate at each step',
            'Filtered by platform',
          ]}
          title="No funnel yet"
        />
      )

    case 'content':
      return (
        <LockedTab
          body={`Which posts, formats and hooks work best is measured from your own posts' results. ${none} The formats your Niche Scan found are on the Niche Scan page until then.`}
          connected={connected}
          extra={
            <p className="m-0 text-caption text-text-muted">
              Best times to post appear once there are about 10 posts with results. Until then we do
              not guess them.
            </p>
          }
          shows={[
            'Top posts ranked by your goal, not by views',
            'Formats and hooks, ranked by results',
            'Your best times to post, from your own audience',
          ]}
          title="No content results yet"
        />
      )

    case 'accounts':
      return (
        <LockedTab
          body={`Each connected Instagram, TikTok or YouTube account gets its own card with its own numbers. ${none} ${BOTH_PRIVATE_UNTIL_APPROVED}`}
          connected={connected}
          shows={[
            'One card per connected account',
            'Followers, reach and hold for each',
            'Which account is growing fastest',
          ]}
          title="No account measurements yet"
        />
      )

    case 'insights': {
      const metrics = await readResultsMetrics(range)
      const note = await readWeeklyNote(range, metrics)
      return (
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex justify-end">
            <RangeTabs current={range} tab="insights" />
          </div>
          <WeeklyNoteCard days={range} note={note} />
        </div>
      )
    }

    case 'overview':
    default:
      return <LiveOverview connected={connected} range={range} />
  }
}

async function LiveOverview({ range, connected }: { readonly range: RangeDays; readonly connected: number }) {
  const [metrics, goal, scan] = await Promise.all([
    readResultsMetrics(range),
    readGoalCascade().catch(() => null),
    readLatestNicheReport().catch(() => null),
  ])
  const report = scan?.report ?? null
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-meta text-text-muted">
          Measured from your own account. Each figure is compared with the previous {range} days.
        </p>
        <RangeTabs current={range} tab="overview" />
      </div>
      <GoalCard goal={goal} isLive />
      <MetricGroup
        cards={productionCards(metrics.production, range)}
        id="production"
        note="Tier 1 · our system"
        title="Production"
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <MetricGroup
          cards={qualityCards(metrics.quality, range)}
          id="quality"
          note="Tier 6 · Compliance agent"
          title="Quality and safety"
        />
        <MetricGroup
          cards={operationsCards(metrics.operations, range)}
          id="operations"
          note="Tier 7 · job queue"
          title="Agent operations"
        />
      </div>
      {report === null ? null : (
        <NicheContext
          lengths={report.findings.lengths}
          niche={report.niche}
          plan={planFromPatterns(report.findings.postingPatterns)}
          posts={report.findings.sourcesUsed.filter((source) => source.kind === 'post').length}
          sources={report.findings.sourcesUsed.length}
        />
      )}
      <LockedTiers connected={connected} tiers={LOCKED_TIERS} />
    </div>
  )
}
