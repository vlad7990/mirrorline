import { describe, expect, test } from 'vitest'

import { isPostUrl, parseSource } from './report'

describe('a source marked post is a post (D182)', () => {
  test('recognises individual posts and videos', () => {
    expect(isPostUrl('https://www.tiktok.com/@chonkycatto/video/7154891947939859758')).toBe(true)
    expect(isPostUrl('https://www.instagram.com/reel/C9abcDEF/')).toBe(true)
    expect(isPostUrl('https://www.instagram.com/p/C9abcDEF/')).toBe(true)
    expect(isPostUrl('https://www.youtube.com/shorts/abc123')).toBe(true)
    expect(isPostUrl('https://www.youtube.com/watch?v=abc123')).toBe(true)
    expect(isPostUrl('https://youtu.be/abc123')).toBe(true)
    // The platforms' own trend tools count (12 §1).
    expect(isPostUrl('https://www.tiktok.com/business/creativecenter/top-ads')).toBe(true)
    expect(isPostUrl('https://www.facebook.com/ads/library/?id=123')).toBe(true)
  })

  test('refuses profiles, hashtag and search pages, and articles', () => {
    expect(isPostUrl('https://www.instagram.com/precisionecm/')).toBe(false)
    expect(isPostUrl('https://www.tiktok.com/@danielting77')).toBe(false)
    expect(isPostUrl('https://www.tiktok.com/tag/ecurepair')).toBe(false)
    expect(isPostUrl('https://www.youtube.com/@channel')).toBe(false)
    expect(
      isPostUrl(
        'https://www.seattletimes.com/business/60-million-tiktok-views-in-a-few-days-how-a-south-florida-auto-body-shops-videos-went-viral/',
      ),
    ).toBe(false)
    expect(isPostUrl('not a url')).toBe(false)
  })

  test('downgrades a claimed post that is not one to a guide', () => {
    expect(parseSource({ url: 'https://www.instagram.com/precisionecm/', kind: 'post' })?.kind).toBe(
      'guide',
    )
    expect(
      parseSource({ url: 'https://www.tiktok.com/@x/video/7530834211813494036', kind: 'post' })?.kind,
    ).toBe('post')
    expect(parseSource({ url: 'https://rend.ai/blog/auto-repair-shop-videos', kind: 'guide' })?.kind).toBe(
      'guide',
    )
  })
})
