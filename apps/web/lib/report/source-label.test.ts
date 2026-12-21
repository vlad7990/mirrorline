import { describe, expect, test } from 'vitest'

import { sourceLabel } from './source-label'

const url = 'https://www.tiktok.com/@shop/video/1'

describe('sourceLabel (D210)', () => {
  test('an untitled post borrows its example format name', () => {
    const label = sourceLabel(
      { title: 'tiktok.com', domain: 'tiktok.com', url, kind: 'post' },
      new Map([[url, 'Board-level repair reveal']]),
    )
    expect(label).toEqual({ title: 'TikTok post · Board-level repair reveal', showDomain: false })
  })

  test('an untitled post with no example still names the platform', () => {
    expect(sourceLabel({ title: url, domain: 'tiktok.com', url, kind: 'post' }, new Map()).title).toBe(
      'TikTok post',
    )
  })

  test('a titled source is left as it is', () => {
    expect(
      sourceLabel({ title: 'Short-form video ideas', domain: 'x.com', url, kind: 'guide' }, new Map()),
    ).toEqual({ title: 'Short-form video ideas', showDomain: true })
  })
})
