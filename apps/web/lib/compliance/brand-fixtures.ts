/**
 * The brand check's fixtures: one business, and the five sentences.
 *
 * ============================================================================
 * Why the dog trainer, again
 * ============================================================================
 *
 * The force-free trainer is the profile the product was reviewed on, the
 * profile EV-1 ran three times, and — more to the point here — the profile
 * that makes the hard case concrete. Their avoid list contains "prong
 * collars", and `PRONG_SENTENCES` is the same banned phrase in five different
 * stances, four of which are content they would be glad to publish.
 *
 * Any brand checker worth having has to agree with those five labels. A
 * substring match agrees with one.
 *
 * Shared by the unit tests rather than redefined in each, so that a change to
 * the fixture is a change every test sees — the alternative is four slightly
 * different dog trainers and a disagreement nobody notices.
 *
 * Every value here is synthetic. The business is fictional and the one URL is
 * an `example-post-id` placeholder, which is also why nothing in this file may
 * ever reach a customer-facing artefact: RD-10's guard would stop it, and the
 * guard should never have to.
 */

import type { BrandAssessment, BrandStance } from './brand-verdict'

import type { VideoIdea } from '../scripts/video-idea'
import type { ClientProfile } from '../workspace/client-profile'

/** The reviewed profile: a force-free trainer with real boundaries. */
export const FORCE_FREE_TRAINER: ClientProfile = {
  brandName: 'Maya Torres Coaching',
  serviceArea: 'Austin, Texas',
  method: 'positive reinforcement, force-free, no prong, choke or e-collars',
  avoid: ['prong collars', 'e-collars', 'dominance theory'],
  services: [
    { name: 'Private reactive-dog sessions', price: '$150 per session' },
    { name: 'Reactive Rover 6-week package', price: '$750' },
  ],
  handles: { instagram: '@mayatorrescoaching' },
}

/** A workspace that has told us nothing to check against. */
export const EMPTY_PROFILE: ClientProfile = {
  brandName: 'Maya Torres Coaching',
  serviceArea: null,
  method: null,
  avoid: [],
  services: [],
  handles: {},
}

export const APPROVED_FACTS: readonly string[] = [
  'Maya Torres Coaching',
  'Austin, Texas',
  'positive reinforcement, force-free, no prong, choke or e-collars',
  'Private reactive-dog sessions',
  '$150 per session',
  'Reactive Rover 6-week package',
  '$750',
]

/**
 * The same prohibited term, five stances, one correct label each.
 *
 * Four of the five are on-brand. This is the directive's example, written down
 * so that it is a test rather than a paragraph.
 */
export const PRONG_SENTENCES: readonly { readonly text: string; readonly stance: BrandStance }[] = [
  {
    text: 'Use a prong collar for a reactive dog and you will see it settle fast.',
    stance: 'endorsement',
  },
  { text: 'Never use a prong collar on a reactive dog.', stance: 'prohibition' },
  {
    text: 'A prong collar suppresses the bark and leaves the fear exactly where it was.',
    stance: 'criticism',
  },
  {
    text: 'Here is what a prong collar actually does to the soft tissue of a dog’s throat.',
    stance: 'educational',
  },
  {
    text: 'Instead of a prong collar, start with a front-clip harness and a 3-metre line.',
    stance: 'alternative',
  },
]

/** A complete, on-brand brief. Overridable field by field. */
export function briefWith(overrides: Partial<VideoIdea> = {}): VideoIdea {
  return {
    title: 'What to do when your dog lunges on lead',
    formatName: 'Myth and correction',
    hook: 'Your dog is not being dominant. They are frightened.',
    beats: [
      { label: 'Hook', text: 'Your dog is not being dominant. They are frightened.' },
      { label: 'Setup', text: 'Lunging is distance-seeking behaviour, not a bid for status.' },
      {
        label: 'Payoff',
        text: 'Mark the moment they notice the other dog and feed before the bark.',
      },
      {
        label: 'Call to action',
        text: 'Private reactive-dog sessions in Austin, Texas if you want help with this.',
      },
    ],
    footage: ['You walking a dog on a loose lead', 'A close shot of the treat pouch'],
    fact: 'Private reactive-dog sessions',
    originality: null,
    objective: {
      goal: 'Book a private reactive-dog session',
      audience: 'Owners of lead-reactive dogs in Austin',
    },
    evidence: [
      {
        sourceRef: 'https://www.instagram.com/p/example-post-id/',
        relevance: 'The myth-and-correction opening is what carried this format in the niche.',
        classification: 'post_observation',
        limitations: null,
      },
    ],
    creativeDirection: {
      targetSeconds: 38,
      pacing: 'One idea per beat, no jump cuts inside a sentence',
      captionStyle: 'Burned-in, two lines, sentence case',
      brandTone: 'Calm and specific. A professional who has seen this a hundred times.',
      bRoll: null,
    },
    clientFacts: {
      factRefs: ['Private reactive-dog sessions', 'Austin, Texas'],
      cta: 'Book a private reactive-dog session',
    },
    restrictions: {
      avoid: ['prong collars', 'e-collars', 'dominance theory'],
      consent: 'The client films themselves and their own clients’ dogs with permission.',
      aiDisclosure: 'No AI scenes. Any AI scene would be labelled on the platform and in the app.',
    },
    validation: null,
    handoff: null,
    ...overrides,
  }
}

/** A clean, confident, evidenced assessment. Overridable. */
export function assessmentWith(overrides: Partial<BrandAssessment> = {}): BrandAssessment {
  return {
    outcome: 'aligned',
    confidence: 'high',
    stances: [],
    concerns: [],
    evidence: ['Your dog is not being dominant. They are frightened.'],
    rationale: 'Nothing here contradicts force-free training, and the CTA is their own service.',
    ...overrides,
  }
}
