import { describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { VideoIdea } from '@/lib/scripts/video-idea'

import { checkRevision, revisionCorpora } from './revise'

const IDEA = {
  title: 'Three ABS Codes That Always Mean the Module, Not the Sensor',
  formatName: 'Module capability explainer',
  hook: 'If your ABS light will not clear, it is probably not the sensor.',
  beats: [{ label: 'Hook', text: 'Tech on camera by the module shelf.' }],
  footage: ['Tech talking to camera in the shop'],
  fact: 'SPIK repairs ABS modules',
} as unknown as VideoIdea

const CORPORA = revisionCorpora(
  [
    {
      name: 'Module capability explainer',
      whyItWorks: 'Naming the fault before the bench work lets a viewer recognise their own car.',
      beats: ['Name the symptom', 'Show the bench test', 'Invite them in'],
    } as never,
  ],
  [],
)

describe('checkRevision (D192)', () => {
  test('a title without the absolute passes, and the body carries it', () => {
    const result = checkRevision({
      title: '  Three ABS Codes That Usually Mean the Module  ',
      idea: IDEA,
      body: '',
      corpora: CORPORA,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.title).toBe('Three ABS Codes That Usually Mean the Module')
      expect(result.body.split('\n')[0]).toBe(result.title)
      expect(result.verdict.outcome).toBe('passed')
    }
  })

  test('a title that still says always is refused, naming the word', () => {
    const result = checkRevision({ title: 'This Always Works', idea: IDEA, body: '', corpora: CORPORA })
    expect(result).toEqual({
      ok: false,
      reason: 'The title still says “always”. Reword it without an absolute.',
    })
  })

  test('with nothing to compare against, the gate refuses rather than clears', () => {
    const result = checkRevision({
      title: 'A fine new title',
      idea: IDEA,
      body: '',
      corpora: revisionCorpora([], []),
    })
    expect(result.ok).toBe(false)
  })

  test('length is bounded', () => {
    expect(checkRevision({ title: 'ab', idea: null, body: 'x', corpora: CORPORA }).ok).toBe(false)
  })

  test('the corpora match the scan’s shape: research, then the empty own-posts corpus', () => {
    expect(CORPORA.map((corpus) => corpus.label)).toEqual([
      'the research in your niche report',
      'your own last 90 posts',
    ])
  })
})
