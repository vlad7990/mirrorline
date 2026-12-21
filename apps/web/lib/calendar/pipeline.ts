/**
 * Where every piece of content stands, from idea to posted (D211).
 *
 * The calendar used to start at "scheduled", which for every real account is
 * empty: nothing schedules a post until clips exist and the Publisher posts.
 * The best calendars never show a blank week (Buffer fills one with
 * suggested slots; Sprout and Buffer both offer a board by status). This is
 * Mirrorline's board, and the same counts drive the path to a first post.
 */

import { BOTH_PRIVATE_UNTIL_APPROVED } from '../copy/platform-limits'

export type StageKey = 'ideas' | 'to-film' | 'filmed' | 'clips' | 'scheduled' | 'posted'

export interface StageItem {
  readonly id: string
  readonly title: string
  /** One short line under the title, or null. */
  readonly detail: string | null
}

export interface PipelineStage {
  readonly key: StageKey
  readonly label: string
  /** Who or what moves an item out of this stage. */
  readonly owner: string
  readonly count: number
  readonly items: readonly StageItem[]
  readonly href: string | null
}

export interface PipelineCounts {
  readonly ideasWaiting: number
  readonly readyToFilm: number
  readonly footageUploaded: number
  readonly clipsChecked: number
  readonly scheduled: number
  readonly posted: number
}

export interface PathStep {
  readonly key: string
  readonly label: string
  readonly detail: string
  readonly done: boolean
  readonly href: string | null
  /** A step that cannot be done yet because the feature is not switched on. */
  readonly opensSoon: boolean
}

/**
 * What has to happen before the first post, ticked from real rows. Each step
 * counts as done when it, or anything after it, has happened — an account
 * that already has clips has plainly uploaded footage.
 */
export function pathToFirstPost(
  counts: PipelineCounts,
  connected: number | null,
  options: { readonly videoEnabled: boolean },
): readonly PathStep[] {
  const clipsOrLater = counts.clipsChecked + counts.scheduled + counts.posted > 0
  const filmedOrLater = counts.footageUploaded > 0 || clipsOrLater
  const ideaOrLater = counts.readyToFilm > 0 || filmedOrLater
  const scheduledOrLater = counts.scheduled + counts.posted > 0
  return [
    {
      key: 'idea',
      label: 'Approve an idea to film',
      detail: ideaOrLater
        ? `${counts.readyToFilm} ready to film`
        : counts.ideasWaiting > 0
          ? `${counts.ideasWaiting} waiting for you in Review`
          : 'Run a Niche Scan to get ideas',
      done: ideaOrLater,
      href: counts.ideasWaiting > 0 || ideaOrLater ? '/app/review' : '/app/trends',
      opensSoon: false,
    },
    {
      key: 'film',
      label: 'Film it and upload the footage',
      detail: filmedOrLater
        ? `${counts.footageUploaded} uploaded`
        : options.videoEnabled
          ? 'Use the shot list on each idea'
          : 'Film one and keep the file — uploading footage opens soon',
      done: filmedOrLater,
      href: options.videoEnabled ? '/app/upload' : null,
      opensSoon: !options.videoEnabled && !filmedOrLater,
    },
    {
      key: 'clips',
      label: 'Clips are cut and checked',
      detail: clipsOrLater
        ? `${counts.clipsChecked} passed compliance`
        : 'The Multiplier cuts them; Compliance checks each one',
      done: clipsOrLater,
      href: clipsOrLater ? '/app/review' : null,
      opensSoon: !options.videoEnabled && !clipsOrLater,
    },
    {
      key: 'connect',
      label: 'Connect Instagram, TikTok and YouTube',
      detail: connected === null ? 'Could not check your accounts just now' : `${connected} of 3 connected`,
      done: connected !== null && connected > 0,
      href: '/app/settings#connected-accounts',
      opensSoon: false,
    },
    {
      key: 'schedule',
      label: 'Your first post lands here to approve',
      detail: scheduledOrLater
        ? `${counts.scheduled} scheduled`
        : `The Publisher schedules checked clips onto your plan. ${BOTH_PRIVATE_UNTIL_APPROVED}`,
      done: scheduledOrLater,
      href: null,
      opensSoon: !scheduledOrLater,
    },
  ]
}

export function nextStep(steps: readonly PathStep[]): PathStep | null {
  return steps.find((step) => !step.done) ?? null
}
