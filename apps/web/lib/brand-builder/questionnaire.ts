/**
 * The Brand Builder's questionnaire (D219). Detailed enough to build a kit
 * from answers alone, for a client with no site, no deck and no logo.
 *
 * Grouped into short steps so it reads as a conversation, not a form. Every
 * question is optional: the agent says what it could not decide rather than
 * guessing, and asks about it afterwards.
 */

export type QuestionKind = 'text' | 'long' | 'choice' | 'multi' | 'scale'

export interface Question {
  readonly id: string
  readonly kind: QuestionKind
  readonly label: string
  readonly hint?: string
  readonly options?: readonly string[]
  /** For a scale: the two ends. */
  readonly ends?: readonly [string, string]
}

export interface Step {
  readonly id: string
  readonly title: string
  readonly intro: string
  readonly questions: readonly Question[]
}

export const STEPS: readonly Step[] = [
  {
    id: 'business',
    title: 'Your business',
    intro: 'What you do and for whom, in your own words.',
    questions: [
      { id: 'oneLine', kind: 'text', label: 'Describe what you do in one sentence', hint: 'As you would to a new customer.' },
      { id: 'customer', kind: 'long', label: 'Who is your best customer?', hint: 'Who they are, what they need, what worries them.' },
      { id: 'different', kind: 'long', label: 'Why do customers pick you over others?' },
      { id: 'goal', kind: 'choice', label: 'What should your videos do first?', options: ['Bring calls and bookings', 'Build trust and authority', 'Grow followers', 'Sell a product', 'Recruit staff'] },
    ],
  },
  {
    id: 'personality',
    title: 'Your personality',
    intro: 'How your brand sounds. Slide each one to where you sit.',
    questions: [
      { id: 'formal', kind: 'scale', label: 'Tone', ends: ['Casual', 'Formal'] },
      { id: 'playful', kind: 'scale', label: 'Mood', ends: ['Playful', 'Serious'] },
      { id: 'bold', kind: 'scale', label: 'Energy', ends: ['Calm', 'Bold'] },
      { id: 'expert', kind: 'scale', label: 'Voice', ends: ['Friendly neighbour', 'Technical expert'] },
      { id: 'adjectives', kind: 'multi', label: 'Pick up to three words that fit', options: ['Trustworthy', 'Fast', 'Precise', 'Warm', 'Premium', 'Affordable', 'Local', 'Innovative', 'Straight-talking', 'Fun', 'Calm', 'Expert'] },
    ],
  },
  {
    id: 'words',
    title: 'Your words',
    intro: 'Phrases that sound like you, and ones that never should.',
    questions: [
      { id: 'phrases', kind: 'long', label: 'Phrases you or your customers actually say', hint: 'One per line. Real ones are best.' },
      { id: 'never', kind: 'long', label: 'Words or claims you never want in a video', hint: 'One per line.' },
      { id: 'cta', kind: 'text', label: 'What should viewers do at the end?', hint: 'For example: "Book a diagnostic", "Call the shop".' },
    ],
  },
  {
    id: 'look',
    title: 'Your look',
    intro: 'What your videos should feel like on a phone.',
    questions: [
      { id: 'colours', kind: 'text', label: 'Colours you already use or love', hint: 'Names or hex codes, e.g. "navy and orange", "#12545A".' },
      { id: 'feel', kind: 'choice', label: 'Overall feel', options: ['Clean and minimal', 'Bold and loud', 'Warm and natural', 'Dark and premium', 'Bright and friendly'] },
      { id: 'captions', kind: 'choice', label: 'Caption style you like', options: ['Big bold words with a highlight', 'Elegant serif', 'Small and clean'] },
      { id: 'avoidLook', kind: 'text', label: 'Anything visual to avoid?', hint: 'A colour, a style, a competitor’s look.' },
    ],
  },
  {
    id: 'reference',
    title: 'A reference you like',
    intro: 'Someone else’s site or images. The agent borrows the feeling, never their name, logo or words.',
    questions: [
      { id: 'referenceLikes', kind: 'multi', label: 'What do you like about it?', options: ['Colours', 'Fonts', 'Layout', 'Tone of voice', 'Energy', 'Photography'] },
      { id: 'referenceNote', kind: 'text', label: 'Anything else about it?', hint: 'For example: "clean like this, but warmer".' },
    ],
  },
]

/** The questionnaire proper; the reference step lives on its own tab. */
export const QUESTION_STEPS = STEPS.filter((step) => step.id !== 'reference')
export const REFERENCE_STEP = STEPS.find((step) => step.id === 'reference') as Step

export type Answers = Readonly<Record<string, string | readonly string[] | number>>

export function parseAnswers(value: unknown): Answers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const ids = new Map(STEPS.flatMap((step) => step.questions).map((question) => [question.id, question]))
  const out: Record<string, string | readonly string[] | number> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const question = ids.get(key)
    if (!question) continue
    if (question.kind === 'scale') {
      const number = Number(raw)
      if (Number.isFinite(number)) out[key] = Math.min(100, Math.max(0, Math.round(number)))
    } else if (question.kind === 'multi') {
      if (Array.isArray(raw)) out[key] = raw.filter((item): item is string => typeof item === 'string' && (question.options ?? []).includes(item)).slice(0, key === 'referenceLikes' ? 6 : 3)
    } else if (typeof raw === 'string' && raw.trim()) {
      out[key] = raw.trim().slice(0, question.kind === 'long' ? 800 : 200)
    }
  }
  return out
}

export function answeredCount(answers: Answers): number {
  return Object.values(answers).filter((value) => (Array.isArray(value) ? value.length > 0 : value !== '' && value !== undefined)).length
}

export const QUESTION_COUNT = STEPS.reduce((total, step) => total + step.questions.length, 0)

/** The answers as plain text for the agent; scales read as words, not numbers. */
export function answersBrief(answers: Answers): string {
  const lines: string[] = []
  for (const step of STEPS) {
    for (const question of step.questions) {
      const value = answers[question.id]
      if (value === undefined) continue
      if (question.kind === 'scale' && typeof value === 'number' && question.ends) {
        const [left, right] = question.ends
        const lean = value < 35 ? `leans ${left}` : value > 65 ? `leans ${right}` : `between ${left} and ${right}`
        lines.push(`- ${question.label}: ${lean} (${value}/100 toward ${right})`)
      } else {
        lines.push(`- ${question.label}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
      }
    }
  }
  return lines.length > 0 ? lines.join('\n') : '(no questionnaire answers)'
}
