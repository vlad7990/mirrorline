import { describe, expect, test } from 'vitest'

import {
  BRIEF_COMPONENTS,
  FOUR_BEAT_ARC,
  beatArc,
  beatIntentOf,
  briefCompleteness,
} from './brief-contract'
import { UNWRITTEN_BRIEF_COMPONENTS } from './brief-fields'
import type { VideoBeat, VideoIdea } from './video-idea'

function beat(label: string, text = 'Something the client says or does'): VideoBeat {
  return { label, text }
}

/** The four beats the script agent is told to produce, in order. */
function fourBeats(): readonly VideoBeat[] {
  return [beat('Hook'), beat('Setup'), beat('Payoff'), beat('Call to action')]
}

function idea(overrides: Partial<VideoIdea> = {}): VideoIdea {
  return {
    title: 'Stop rewarding the wrong second',
    formatName: 'Common mistake correction',
    hook: 'Is your puppy confused about what you are rewarding?',
    beats: fourBeats(),
    footage: ['Phone on a tripod, side on', 'Three reps the wrong way, then the fix'],
    fact: 'She offers private consultations for reactive dogs',
    originality: null,
    // The default idea carries none of the seven §7.1 components, which is the
    // state every brief written before `brief-fields.ts` is in. Tests that
    // care override them individually, so the base case stays the honest one.
    ...UNWRITTEN_BRIEF_COMPONENTS,
    ...overrides,
  }
}

describe('reading a beat label as a structural intent', () => {
  test.each([
    ['Hook', 'hook'],
    ['hook', 'hook'],
    ['  HOOK  ', 'hook'],
    ['Setup', 'setup'],
    ['Set-up', 'setup'],
    ['Set up', 'setup'],
    ['Payoff', 'payoff'],
    ['Pay-off', 'payoff'],
    ['Pay off', 'payoff'],
    ['Call to action', 'cta'],
    ['CTA', 'cta'],
    ['Call-to-action', 'cta'],
  ] as const)('reads %s as %s', (label, intent) => {
    expect(beatIntentOf(label)).toBe(intent)
  })

  test.each(['Proof', 'Middle bit', 'Beat 2', '', '   '])(
    'returns null for %s rather than guessing',
    (label) => {
      // A label we do not recognise is unknown, not a hook. Guessing would make
      // an unstructured brief look like a structured one.
      expect(beatIntentOf(label)).toBe(null)
    },
  )
})

describe('the four-beat arc', () => {
  test('names the arc once, and it is the one the agent is told to write', () => {
    expect(FOUR_BEAT_ARC).toEqual(['hook', 'setup', 'payoff', 'cta'])
  })

  test('four labelled beats in order have the full arc', () => {
    // Act
    const arc = beatArc(fourBeats())

    // Assert
    expect(arc.intents).toEqual(['hook', 'setup', 'payoff', 'cta'])
    expect(arc.hasFullArc).toBe(true)
    expect(arc.inOrder).toBe(true)
    expect(arc.missing).toEqual([])
    expect(arc.unrecognised).toEqual([])
  })

  test('a missing beat is named, not counted', () => {
    // Arrange — no call to action
    const beats = [beat('Hook'), beat('Setup'), beat('Payoff')]

    // Act
    const arc = beatArc(beats)

    // Assert
    expect(arc.hasFullArc).toBe(false)
    expect(arc.missing).toEqual(['cta'])
  })

  test('the right four beats in the wrong order is not in order', () => {
    // Arrange — payoff before setup
    const beats = [beat('Hook'), beat('Payoff'), beat('Setup'), beat('CTA')]

    // Act
    const arc = beatArc(beats)

    // Assert — every intent is present, so the arc is complete…
    expect(arc.hasFullArc).toBe(true)
    expect(arc.missing).toEqual([])
    // …and the sequence is still wrong, which is a separate fact
    expect(arc.inOrder).toBe(false)
  })

  test('an unrecognised label is reported rather than silently dropped', () => {
    // Arrange
    const beats = [beat('Hook'), beat('Proof'), beat('Payoff'), beat('Call to action')]

    // Act
    const arc = beatArc(beats)

    // Assert
    expect(arc.unrecognised).toEqual(['Proof'])
    expect(arc.missing).toEqual(['setup'])
    expect(arc.hasFullArc).toBe(false)
  })

  test('a duplicated intent does not fill a different slot', () => {
    // Arrange — two hooks and no setup
    const beats = [beat('Hook'), beat('Hook'), beat('Payoff'), beat('Call to action')]

    // Act
    const arc = beatArc(beats)

    // Assert
    expect(arc.missing).toEqual(['setup'])
    expect(arc.hasFullArc).toBe(false)
  })

  test('no beats at all is every intent missing', () => {
    // Act
    const arc = beatArc([])

    // Assert
    expect(arc.intents).toEqual([])
    expect(arc.missing).toEqual(['hook', 'setup', 'payoff', 'cta'])
    expect(arc.hasFullArc).toBe(false)
    expect(arc.inOrder).toBe(true)
  })
})

describe('which of the eleven components a brief carries', () => {
  test('names all eleven components from master §7.1', () => {
    expect(BRIEF_COMPONENTS).toHaveLength(11)
    expect(BRIEF_COMPONENTS).toEqual([
      'identity',
      'objective',
      'evidence',
      'hook',
      'four-beats',
      'shot-list',
      'creative-direction',
      'client-facts',
      'restrictions',
      'validation',
      'handoff',
    ])
  })

  test('a good current-schema idea carries exactly the four it can carry', () => {
    // Arrange — the best a VideoIdea can currently be
    const complete = idea({ originality: null })

    // Act
    const result = briefCompleteness(complete)

    // Assert — identity, hook, four-beats and shot-list are all the schema holds
    expect(result.present).toEqual(['identity', 'hook', 'four-beats', 'shot-list'])
    expect(result.absent).toEqual([
      'objective',
      'evidence',
      'creative-direction',
      'client-facts',
      'restrictions',
      'validation',
      'handoff',
    ])
  })

  test('it is not complete, and that is the honest answer today', () => {
    // Act
    const result = briefCompleteness(idea())

    // Assert — seven components have nowhere to live in the current schema, so
    // no brief can be complete yet. The gate must read false, not true.
    expect(result.isComplete).toBe(false)
  })

  test('client-facts needs a fact reference, not just a fact', () => {
    // Arrange — `fact` is populated, which is all the schema offers
    const result = briefCompleteness(idea({ fact: 'She offers private consultations' }))

    // Assert — a fact with no reference to an approved profile fact cannot be
    // audited, and master §5.2 asks for the reference
    expect(result.absent).toContain('client-facts')
  })

  test('a passing originality verdict is still not the full validation set', () => {
    // Arrange — originality alone; fact and brand verdicts have nowhere to go
    const result = briefCompleteness(
      idea({
        originality: {
          outcome: 'passed',
          similarity: 11,
          limit: 40,
          longestPhrase: { words: 3, phrase: 'the wrong second' },
          phraseWordLimit: 8,
          copiedSentences: [],
          reasons: [],
          attempt: 1,
          isTerminal: true,
          comparedAgainst: ['niche posts'],
          notComparedAgainst: ["the client's own posts"],
        },
      }),
    )

    // Assert
    expect(result.absent).toContain('validation')
  })

  test('an idea with a broken beat arc loses the four-beats component', () => {
    // Arrange
    const result = briefCompleteness(
      idea({ beats: [beat('Hook'), beat('Setup'), beat('Payoff')] }),
    )

    // Assert
    expect(result.present).not.toContain('four-beats')
    expect(result.absent).toContain('four-beats')
  })

  test('an idea with no footage loses the shot list', () => {
    // Act
    const result = briefCompleteness(idea({ footage: [] }))

    // Assert
    expect(result.absent).toContain('shot-list')
  })

  test('an idea with a blank hook loses the hook', () => {
    // Act
    const result = briefCompleteness(idea({ hook: '   ' }))

    // Assert
    expect(result.absent).toContain('hook')
  })

  test('identity needs a format name, because that is what the gate counts on', () => {
    // Act
    const result = briefCompleteness(idea({ formatName: '  ' }))

    // Assert
    expect(result.absent).toContain('identity')
  })

  test('present and absent together are always the eleven, with no overlap', () => {
    // Arrange
    const cases = [idea(), idea({ footage: [], hook: '' }), idea({ beats: [] })]

    for (const candidate of cases) {
      // Act
      const result = briefCompleteness(candidate)

      // Assert
      expect([...result.present, ...result.absent]).toHaveLength(BRIEF_COMPONENTS.length)
      expect(result.present.filter((component) => result.absent.includes(component))).toEqual([])
    }
  })

  test('reports components in the canonical order, not the order they were checked', () => {
    // Act
    const result = briefCompleteness(idea())

    // Assert — stable output makes a stored completeness record comparable
    const ordered = BRIEF_COMPONENTS.filter((component) => result.present.includes(component))
    expect(result.present).toEqual(ordered)
  })

  test('does not mutate the idea it was given', () => {
    // Arrange
    const candidate = idea()
    const before = JSON.stringify(candidate)

    // Act
    briefCompleteness(candidate)

    // Assert
    expect(JSON.stringify(candidate)).toBe(before)
  })
})
