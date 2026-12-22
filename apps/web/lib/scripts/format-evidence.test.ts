import { describe, expect, test } from 'vitest'

import type { BriefEvidenceRef } from './brief-fields'
import { chooseIdeas, matchEvidence, withPostsFirst, type FormatPost } from './format-evidence'
import type { VideoIdea } from './video-idea'

const post = (id: string, ...formatNames: string[]): FormatPost => ({
  url: `https://www.tiktok.com/@a/video/${id}`,
  formatNames,
  detail: null,
})
const ref = (id: string, classification: BriefEvidenceRef['classification'] = 'post_observation') =>
  ({ sourceRef: `https://www.tiktok.com/@a/video/${id}`, classification, relevance: 'why', limitations: null }) as BriefEvidenceRef
const idea = (title: string, formatName: string, evidence: readonly BriefEvidenceRef[] = []) =>
  ({ title, formatName, evidence }) as unknown as VideoIdea
const titles = (ideas: readonly VideoIdea[]) => ideas.map((entry) => entry.title)

describe('withPostsFirst', () => {
  test('a format with a post goes ahead of one without, and order holds otherwise', () => {
    const formats = [{ name: 'Tip' }, { name: 'Before and after' }, { name: 'Q&A' }]
    expect(withPostsFirst(formats, [post('1', 'before and after'), post('2', 'Q&A')]).map((f) => f.name)).toEqual([
      'Before and after',
      'Q&A',
      'Tip',
    ])
  })
})

describe('matchEvidence', () => {
  const names = ['Tip', 'Q&A']

  test('refuses a post that shows a different format', () => {
    const matched = matchEvidence([ref('1'), ref('2')], 'Tip', [post('1', 'Tip'), post('2', 'Q&A')], names)
    expect(matched.kept).toEqual([ref('1')])
    expect(matched.mismatched).toEqual([ref('2')])
  })

  test('keeps a post we cannot tie to any offered format, and a guide', () => {
    const refs = [ref('3'), ref('9', 'industry_guidance')]
    expect(matchEvidence(refs, 'Tip', [post('3', 'Something else')], names).kept).toEqual(refs)
  })
})

describe('chooseIdeas', () => {
  test('three post-backed formats beat the first three written', () => {
    const ideas = [
      idea('a', 'Tip', [ref('1')]),
      idea('b', 'Myth', [ref('9', 'industry_guidance')]),
      idea('c', 'Q&A', [ref('2')]),
      idea('d', 'Before and after', [ref('3')]),
    ]
    expect(titles(chooseIdeas(ideas, 3))).toEqual(['a', 'c', 'd'])
  })

  test('a second idea on one format gives way to a new format', () => {
    const ideas = [idea('a', 'Tip', [ref('1')]), idea('b', 'Tip', [ref('2')]), idea('c', 'Q&A'), idea('d', 'Myth')]
    expect(titles(chooseIdeas(ideas, 3))).toEqual(['a', 'c', 'd'])
  })

  test('never keeps fewer than it could', () => {
    expect(titles(chooseIdeas([idea('a', 'Tip'), idea('b', 'Tip')], 3))).toEqual(['a', 'b'])
  })
})
