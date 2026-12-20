import { describe, expect, test } from 'vitest'

import { firstNameOf, homeSubline, homeTitle } from './home-data'
import { SAMPLE_TODAY_VIDEOS, countByFormat, nextUpId } from './home-today'

describe('the Home header (D184)', () => {
  test('greets the person signed in, never the fixture owner', () => {
    expect(homeTitle(firstNameOf('VLADIMIR BREYGIN'))).toBe('Welcome back, Vladimir')
    expect(homeTitle(firstNameOf('owner@spikauto.com'))).toBe('Welcome back')
    expect(homeTitle(firstNameOf(null))).toBe('Welcome back')
  })

  test('says what is waiting, and nothing when it could not ask', () => {
    expect(homeSubline(0)).toBe('Nothing is waiting on you right now.')
    expect(homeSubline(1)).toBe('One thing is waiting for your review.')
    expect(homeSubline(4)).toBe('4 things are waiting for your review.')
    expect(homeSubline(null)).toBe('Here is your day at a glance.')
  })
})

describe('Today as videos (D184)', () => {
  test('has shorts and the long-form episode, in time order', () => {
    const counts = countByFormat(SAMPLE_TODAY_VIDEOS)
    expect(counts.short).toBeGreaterThan(0)
    expect(counts.long).toBe(1)
    const times = SAMPLE_TODAY_VIDEOS.map((video) => video.time24)
    expect([...times].sort()).toEqual(times)
  })

  test('every row has a still, and no colour swatch', () => {
    for (const video of SAMPLE_TODAY_VIDEOS) {
      expect(video.posterSrc).toMatch(/^\/(reels|loop)\/.+\.webp$/)
    }
  })

  test('the long-form row carries the YouTube caveat', () => {
    const long = SAMPLE_TODAY_VIDEOS.find((video) => video.format === 'long')
    expect(long?.platformLine).toMatch(/stay private until our app is approved/)
  })

  test('"Next" sits on the first row still to go out', () => {
    const next = SAMPLE_TODAY_VIDEOS.find((video) => video.id === nextUpId(SAMPLE_TODAY_VIDEOS))
    expect(next?.status === 'scheduled' || next?.status === 'needs-review').toBe(true)
  })
})

describe('origin branding (D186)', () => {
  test('a short cut from the episode is a clip that names it', () => {
    const clip = SAMPLE_TODAY_VIDEOS.find((video) => video.origin === 'clip')
    expect(clip?.originDetail).toBe('From Episode 47')
  })

  test('the AI-scene post is a remake, and the long upload is the episode', () => {
    expect(SAMPLE_TODAY_VIDEOS.find((video) => video.hasAiScenes)?.origin).toBe('remake')
    expect(SAMPLE_TODAY_VIDEOS.find((video) => video.format === 'long')?.origin).toBe('episode')
  })
})
