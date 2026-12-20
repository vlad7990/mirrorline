import { Button, Card, PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Link from 'next/link'

import { firstNameOf, homeSubline, homeTitle } from '@/components/home/home-data'
import { AgentActivityCard, LearningLoopCard } from '@/components/home/home-panels'
import { LocalDate } from '@/components/home/local-date'
import { TodayCard } from '@/components/home/today-card'
import { SampleDataLabel } from '@/components/marketing/primitives'
import { NeedsYouCard } from '@/components/home/needs-you-card'
import { GoalProgress } from '@/components/kpi/goal-progress'
import { SAMPLE_GOAL, SAMPLE_HEADLINE_KPIS } from '@/components/kpi/sample-dashboard'
import { AlertsBoard } from '@/components/studio/alerts-board'
import { KpiGrid } from '@/components/studio/kpi-grid'
import { readRaisedAlerts } from '@/lib/workspace/read-results'
import { readShellFacts } from '@/lib/workspace/read-shell'

/**
 * S2 · Home, the command centre.
 *
 * 03_SCREENS_SPEC: "the client sees in 5 seconds what happened today and what
 * needs them." So the order is: anything off track, where the goal stands,
 * what is waiting on her, what goes out today, and what the agents did while
 * she was away.
 *
 * **16 §5 replaces the four metric tiles with the goal bar and three KPI
 * cards.** The tiles reported views, clicks and calls booked — activity, in
 * the shape every clipping tool reports it. The cards report leads, sends and
 * followers against targets this account agreed to, which is the difference
 * the product is selling. Keeping both would have been four tiles arguing
 * with three cards about which number matters.
 *
 * Alerts come first, above the goal, because they are the only thing on the
 * screen asking her to do something today.
 *
 * DESIGN.md "Layout": a wide main column with a ~320px rail beside it on a
 * desktop. Below `lg` the grid collapses and the rail follows the content,
 * which is also its order in the markup.
 */

export const metadata: Metadata = { title: 'Home' }

export default async function HomePage() {
  /**
   * This workspace's open alerts (B2.4), not the fixtures'.
   *
   * `AlertsBoard` defaults to `RAISED_ALERTS` — the demo workspace's
   * disconnected Instagram — so a real client landing here was told an account
   * they may never have connected had signed us out. The one place in the
   * studio where sample data was not merely decorative but **actionable**: it
   * asked them to go and fix something that was not broken.
   *
   * `null` (the read failed) and `[]` (a quiet week) both render nothing. An
   * alert bar exists to say something needs doing, and neither case does.
   */
  const [alerts, shell] = await Promise.all([readRaisedAlerts(), readShellFacts()])

  return (
    // DESIGN.md: studio surfaces tighten up relative to marketing. 24px rather
    // than 28px between the big blocks, still on the 8px grid.
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<LocalDate />}
        title={homeTitle(firstNameOf(shell.user?.name))}
        description={homeSubline(shell.reviewCount)}
        action={
          <Button asChild variant="primary">
            <Link href="/app/upload">New upload</Link>
          </Button>
        }
      />

      <AlertsBoard alerts={alerts ?? []} />

      {/* D184: everything below the header is the demo account's until this
          one's videos post — non-negotiable 7, said once, above it all. */}
      <div className="flex flex-wrap items-center gap-3">
        <SampleDataLabel />
        <p className="m-0 text-caption text-text-muted">
          The cards below show a sample account until your first videos go out.
        </p>
      </div>

      <Card
        as="section"
        aria-labelledby="home-goal"
        className="log-in stagger flex flex-col gap-6"
        style={{ '--index': 0 } as CSSProperties}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="home-goal" className="m-0 font-heading text-title text-text">
            Your goal
          </h2>
          <Link
            href="/app/goals"
            className="text-label text-primary underline underline-offset-4 dark:text-accent"
          >
            Goals and KPIs
          </Link>
        </div>

        <GoalProgress {...SAMPLE_GOAL} animateFill />
        {/* The three 15 §5 calls "the three most important", for this goal. */}
        <KpiGrid kpis={SAMPLE_HEADLINE_KPIS} columns={3} animateSeries />
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div
          className="log-in stagger flex min-w-0 flex-col gap-5"
          style={{ '--index': 1 } as CSSProperties}
        >
          <NeedsYouCard />
          <TodayCard />
        </div>

        {/* A labelled `section` — a `region` — rather than an `aside`. These
            cards are part of the screen's own content rather than something
            tangential to it, and an `aside` inside `main` is a complementary
            landmark nested in another landmark (axe `moderate`, blocking since
            D75). `section` keeps the name, which is what made the grouping
            worth having. */}
        <section
          aria-label="Agents and results"
          className="log-in stagger flex min-w-0 flex-col gap-5"
          style={{ '--index': 2 } as CSSProperties}
        >
          <AgentActivityCard />
          <LearningLoopCard />
        </section>
      </div>
    </div>
  )
}
