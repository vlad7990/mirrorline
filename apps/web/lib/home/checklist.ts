/**
 * Getting started (D186): the five things a new account does before the
 * service can run, as a list Home can tick off from real rows.
 *
 * Every step is decided by data the account itself holds — nothing is ticked
 * because a person clicked "done". A step whose read failed counts as not
 * done, so the list errs towards one more nudge rather than a false tick.
 */

import { YOUTUBE_PRIVATE_UNTIL_APPROVED } from '@/lib/copy/platform-limits'

export interface SetupFacts {
  /** The client profile has a business name. */
  readonly hasProfile: boolean
  /** A Niche Scan report exists. */
  readonly hasScan: boolean
  /** Instagram, TikTok and YouTube connected, of three; null if unknown. */
  readonly connectedAccounts: number | null
  /** A long video has been uploaded. */
  readonly hasUpload: boolean
  /** A post has been approved onto the calendar, or gone out. */
  readonly hasApprovedPost: boolean
}

export interface ChecklistStep {
  readonly key: 'profile' | 'scan' | 'accounts' | 'upload' | 'approve'
  readonly title: string
  readonly detail: string
  readonly href: string
  readonly actionLabel: string
  readonly done: boolean
}

export function buildChecklist(facts: SetupFacts): readonly ChecklistStep[] {
  const connected = facts.connectedAccounts ?? 0
  return [
    {
      key: 'profile',
      title: 'Tell us about your business',
      detail: 'Your name, what you sell and who buys it. The agents write for that.',
      href: '/app/trends',
      actionLabel: 'Add details',
      done: facts.hasProfile,
    },
    {
      key: 'scan',
      title: 'Run your Niche Scan',
      detail: 'Find the formats growing in your niche, with links to real posts.',
      href: '/app/trends',
      actionLabel: 'Run a scan',
      done: facts.hasScan,
    },
    {
      key: 'accounts',
      title: 'Connect your accounts',
      detail:
        connected === 0
          ? `Instagram, TikTok and YouTube, through their official sign-in. ${YOUTUBE_PRIVATE_UNTIL_APPROVED}`
          : `${connected} of 3 connected. ${YOUTUBE_PRIVATE_UNTIL_APPROVED}`,
      href: '/app/settings#connected-accounts',
      actionLabel: 'Connect',
      done: connected >= 3,
    },
    {
      key: 'upload',
      title: 'Upload a long video',
      detail: 'A podcast, webinar or talk you own. We cut it into short clips.',
      href: '/app/upload',
      actionLabel: 'Upload',
      done: facts.hasUpload,
    },
    {
      key: 'approve',
      title: 'Approve your first post',
      detail: 'Nothing goes out until you say yes.',
      href: '/app/review',
      actionLabel: 'Review',
      done: facts.hasApprovedPost,
    },
  ]
}

/** The first step still open, which the card points at. */
export function nextStep(steps: readonly ChecklistStep[]): ChecklistStep | null {
  return steps.find((step) => !step.done) ?? null
}

export function doneCount(steps: readonly ChecklistStep[]): number {
  return steps.filter((step) => step.done).length
}
