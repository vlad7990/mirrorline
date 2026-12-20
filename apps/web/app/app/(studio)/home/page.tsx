import { Button, PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Link from 'next/link'

import { firstNameOf, homeSubline, homeTitle } from '@/components/home/home-data'
import { AgentActivityCard, LearningLoopCard } from '@/components/home/home-panels'
import { LocalDate } from '@/components/home/local-date'
import {
  BestVideoCard,
  EpisodesCard,
  GoalCard,
  SetupChecklistCard,
  WeekStripCard,
} from '@/components/home/home-cards'
import {
  SAMPLE_BEST_VIDEO,
  SAMPLE_EPISODES,
  SAMPLE_TODAY_VIDEOS,
  SAMPLE_WEEK_STRIP,
} from '@/components/home/home-today'
import { TodayCard } from '@/components/home/today-card'
import { NeedsYouCard } from '@/components/home/needs-you-card'
import { AlertsBoard } from '@/components/studio/alerts-board'
import { ReadyToFilmCard } from '@/components/review/ready-to-film-card'
import { readHomeData } from '@/lib/home/read-home'
import { readReadyToFilmList } from '@/lib/review/read-review'
import { isVideoEnabled } from '@/lib/video/feature-flag'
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
  const [alerts, shell, home, readyToFilm] = await Promise.all([
    readRaisedAlerts(),
    readShellFacts(),
    readHomeData(),
    readReadyToFilmList().catch(() => []),
  ])

  /**
   * D186: once this account has an upload, a post or a draft of its own, each
   * card shows the real thing — empty if it is empty. Until then the cards show
   * the sample account. Either way a card that is sample says so on itself,
   * so a mixed screen is never ambiguous.
   */
  const live = home.isLive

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

      {/* Real from the first visit: every step is ticked from this
          account's own rows. Gone once all five are done. */}
      <SetupChecklistCard steps={home.checklist} />

      <WeekStripCard days={live ? home.week : SAMPLE_WEEK_STRIP} isSample={!live} />

      {/* D187: this account's goal when set; a prompt to set one on a live
          account; the labelled sample only for an account with nothing. */}
      <GoalCard goal={home.goal} isLive={live} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div
          className="log-in stagger flex min-w-0 flex-col gap-5"
          style={{ '--index': 1 } as CSSProperties}
        >
          <NeedsYouCard liveItems={live ? home.needsYou : null} />
          {/* D191: approved and waiting for a camera. Real only; absent when empty. */}
          <ReadyToFilmCard items={readyToFilm} canUpload={isVideoEnabled()} compact />
          <TodayCard videos={live ? home.today : SAMPLE_TODAY_VIDEOS} isSample={!live} />
          <EpisodesCard episodes={live ? home.episodes : SAMPLE_EPISODES} isSample={!live} />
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
          {/* No per-post metrics exist until the Publisher posts, so a live
              account sees the empty state rather than the sample's winner. */}
          <BestVideoCard video={live ? null : SAMPLE_BEST_VIDEO} isSample={!live} />
          <AgentActivityCard lines={home.activity.length > 0 ? home.activity : live ? [] : null} isLive={live} />
          <LearningLoopCard isLive={live} />
        </section>
      </div>
    </div>
  )
}
