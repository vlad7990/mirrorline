import { describe, expect, test } from 'vitest'

import type { OriginalityVerdict } from '@/lib/originality/gate'
import type { VideoIdea } from '@/lib/scripts/video-idea'

import { clearedShare, ideaFor, originalityCheck, toReviewIdea } from './review-model'

const VERDICT = {
  outcome: 'passed',
  similarity: 1,
  limit: 30,
  attempt: 1,
} as unknown as OriginalityVerdict

const IDEA = {
  title: 'Three ABS Codes That Always Mean the Module, Not the Sensor',
  formatName: 'Diagnose-and-repair reveal',
  hook: 'Your ABS light is probably not the sensor.',
  beats: [{ label: 'Hook', text: 'Show the dash light.' }],
  footage: ['The scan tool on the dash'],
  fact: 'SPIK repairs ABS modules',
} as unknown as VideoIdea

describe('review model (D188)', () => {
  test('the originality check reads as a sentence, from whole percentages', () => {
    expect(originalityCheck(VERDICT)).toMatchObject({
      label: 'Original wording',
      detail: '1% overlap with the sources, under the 30% limit',
      tone: 'pass',
    })
    expect(originalityCheck(null).tone).toBe('info')
  })

  test('an idea that says "always" carries a warning, and its script', () => {
    const idea = toReviewIdea(
      { id: 'd', title: IDEA.title, originality: VERDICT, createdAt: '2026-12-19T00:00:00Z' },
      IDEA,
      null,
    )
    expect(idea.claimWarning?.toLowerCase()).toBe('always')
    expect(idea.checks.some((check) => check.tone === 'warn')).toBe(true)
    expect(idea.hook).toBe(IDEA.hook)
    expect(idea.footage).toEqual(IDEA.footage)
  })

  test('drafts find their idea by title, ignoring case and spaces', () => {
    expect(ideaFor('  three abs codes that always mean the module, not the sensor ', [IDEA])).toBe(IDEA)
    expect(ideaFor('Something else', [IDEA])).toBeNull()
  })

  test('cleared share', () => {
    expect(clearedShare(0, 0)).toBe(1)
    expect(clearedShare(1, 3)).toBe(0.25)
  })
})
