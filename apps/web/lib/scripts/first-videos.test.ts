/**
 * What the script agent is asked for, and what it is given to cite.
 *
 * These tests exist because of a bug caught while writing D161: `SCRIPT_SYSTEM`
 * rule 8 tells the agent to copy every `sourceRef` from "the EXAMPLES or
 * SOURCES given to you below" — and the prompt did not contain them. The agent
 * had exactly two options, return no evidence or invent a plausible URL, and
 * the second one is a fabricated citation written in good faith.
 *
 * So the assertion that matters here is **the instruction and the data agree**:
 * every URL the agent may cite is actually in the prompt, and when there are
 * none the prompt says so rather than leaving a heading with nothing under it.
 *
 * `writeFirstVideos` itself is not exercised — it needs a live Anthropic
 * client, and `scan-eval.live.test.ts` is where that is paid for. These cover
 * the two seams that can be checked for free and would otherwise only fail in
 * a $5 eval.
 */

import { describe, expect, it } from 'vitest'

import type { FormatFinding, ReportSource } from '../niche-scan/report'
import type { ClientProfile } from '../workspace/client-profile'

import { IDEA_SCHEMA, SCRIPT_SYSTEM, userPrompt } from './first-videos'
import type { FormatPost } from './format-evidence'

const PROFILE: ClientProfile = {
  brandName: 'Oakline Dog Training',
  serviceArea: 'Austin',
  method: 'force-free',
  avoid: ['prong collars'],
  services: [{ name: 'Reactive dog intensive', price: '$450 for 4 sessions' }],
  handles: {},
}

const FORMATS: readonly FormatFinding[] = [
  {
    name: 'Myth vs fact',
    whyItWorks: 'Names a belief the viewer holds in the first second.',
    beats: ['State the myth', 'Correct it', 'Give the fact', 'CTA'],
    fit: 9,
    fitReason: 'Fit 9: she answers this weekly.',
  },
]

function example(url: string, formatNames: readonly string[] = ['Myth vs fact']): FormatPost {
  return { url, formatNames, detail: 'tiktok · hook: contrarian claim · why: The myth is on screen first.' }
}

function source(url: string): ReportSource {
  return { title: 'An agency guide to short video', url, domain: 'example.com', kind: 'guide' }
}

describe('the citable set reaches the prompt', () => {
  it('lists every example URL the agent is allowed to cite', () => {
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      FORMATS,
      [example('https://example.com/post/a'), example('https://example.com/post/b')],
      [],
    )

    expect(prompt).toContain('https://example.com/post/a')
    expect(prompt).toContain('https://example.com/post/b')
  })

  it('lists source URLs too', () => {
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      FORMATS,
      [],
      [source('https://example.com/a-guide')],
    )

    expect(prompt).toContain('https://example.com/a-guide')
  })

  it('uses the same headings the rule names, so instruction and data match', () => {
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      FORMATS,
      [example('https://example.com/post/a')],
      [source('https://example.com/a-guide')],
    )

    // Rule 8 says "copied exactly from the EXAMPLES or SOURCES given to you
    // below". If these headings drift, the rule points at nothing.
    expect(SCRIPT_SYSTEM).toContain('EXAMPLES')
    expect(SCRIPT_SYSTEM).toContain('SOURCES')
    expect(prompt).toContain('EXAMPLES')
    expect(prompt).toContain('SOURCES')
  })

  it('says plainly that there are none rather than leaving an empty heading', () => {
    // An empty list under a heading reads as "cite from here" with nothing to
    // cite, which is the state most likely to produce an invented URL.
    const prompt = userPrompt('dog trainers', PROFILE, FORMATS, [], [])

    expect(prompt).toContain('none were found')
    expect(prompt).toContain('empty "evidence" list')
  })

  it('omits the sources block entirely when the scan consulted no guides', () => {
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      FORMATS,
      [example('https://x.example/1')],
      [],
    )

    expect(prompt).not.toContain('SOURCES')
  })

  it('marks guidance as an opinion rather than proof a format works', () => {
    const prompt = userPrompt('dog trainers', PROFILE, FORMATS, [], [source('https://g.example/1')])

    expect(prompt).toContain('opinion')
  })

  it('lists each post under the format it shows, and says when a format has none', () => {
    const second: FormatFinding = { ...(FORMATS[0] as FormatFinding), name: 'Day in the life' }
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      [...FORMATS, second],
      [example('https://example.com/post/a'), example('https://example.com/post/b', [])],
      [],
    )

    expect(prompt).toMatch(/Format "Myth vs fact":\n- https:\/\/example\.com\/post\/a/)
    expect(prompt).toMatch(/Format "Day in the life":\n {2}no post was found/)
    expect(prompt).toMatch(/Not tied to a format above:\n- https:\/\/example\.com\/post\/b/)
  })

  it('never lists a post as published guidance', () => {
    const url = 'https://example.com/post/a'
    const prompt = userPrompt('dog trainers', PROFILE, FORMATS, [example(url)], [{ ...source(url), kind: 'post' }])

    expect(prompt).not.toContain('SOURCES')
    expect(prompt.split(url)).toHaveLength(2)
  })

  it('does not put view counts in the citable list', () => {
    // A number invites "it got 41,000 views" as the whole relevance line, and
    // the gate is asking whether the pattern suits *this* client.
    const prompt = userPrompt(
      'dog trainers',
      PROFILE,
      FORMATS,
      [example('https://x.example/1')],
      [],
    )

    expect(prompt).not.toContain('41000')
    expect(prompt).not.toContain('41,000')
  })

  it('still carries the niche, the profile and the format beats', () => {
    const prompt = userPrompt('dog trainers', PROFILE, FORMATS, [], [])

    expect(prompt).toContain('dog trainers')
    expect(prompt).toContain('Oakline Dog Training')
    expect(prompt).toContain('State the myth')
  })
})

describe('the response schema asks for the four model-written components', () => {
  const item = IDEA_SCHEMA.properties.ideas.items
  const required: readonly string[] = item.required

  it.each(['objective', 'evidence', 'creativeDirection', 'clientFacts'])('requires %s', (field) => {
    expect(required).toContain(field)
  })

  it('keeps requiring the six fields it always did', () => {
    for (const field of ['title', 'formatName', 'hook', 'beats', 'footage', 'fact']) {
      expect(required).toContain(field)
    }
  })

  it.each(['restrictions', 'validation', 'handoff'])(
    'never asks the model for %s, because we derive it',
    (field) => {
      // D161. A model restating the avoid-list paraphrases it, a brief does
      // not grade its own validation, and a model-chosen brief ID is a
      // collision. If one of these appears here, that reasoning was lost.
      expect(required).not.toContain(field)
      expect(Object.keys(item.properties)).not.toContain(field)
    },
  )

  it('never asks the model for an evidence classification', () => {
    // The class is read off our record of the matched source. Asking for it
    // would let a model promote a guide into the one class the gate counts.
    const evidenceItem = item.properties.evidence.items

    expect(Object.keys(evidenceItem.properties)).not.toContain('classification')
    expect(evidenceItem.required).toEqual(['sourceRef', 'relevance'])
  })

  it('asks for a whole number of seconds', () => {
    expect(item.properties.creativeDirection.properties.targetSeconds.type).toBe('integer')
  })
})

describe('the rules the agent is given', () => {
  it('forbids writing a URL that was not supplied', () => {
    expect(SCRIPT_SYSTEM).toContain('never guess one')
  })

  it('says what happens to an unmatched reference, so the rule has a consequence', () => {
    expect(SCRIPT_SYSTEM).toContain('discarded')
  })

  it('tells the agent to return an empty list rather than filling it', () => {
    expect(SCRIPT_SYSTEM).toContain('return an empty list rather than filling it')
  })

  it('still forbids reusing a sentence from the research', () => {
    expect(SCRIPT_SYSTEM).toContain('Never reuse a sentence')
  })
})
