/**
 * The Brand Builder's draft (D219): the schema the model must answer in, and
 * a defensive parse of what it returned.
 *
 * Every field carries the reason the agent chose it, in words the client can
 * judge ("from the orange on your site's header"). A field the agent could
 * not ground is left empty and listed in `couldNotDecide`, and up to three
 * follow-up questions say what would settle it — the "asks a few questions"
 * half of the job.
 */

import { CAPTION_STYLES, parseKit, phrases, type BrandKit } from '../brand-kit/kit'

export interface FollowUp {
  readonly id: string
  readonly question: string
  readonly options: readonly string[]
}

export interface BrandDraft {
  readonly kit: BrandKit
  readonly neverWords: readonly string[]
  readonly reasons: Readonly<Record<string, string>>
  readonly summary: string
  readonly couldNotDecide: readonly string[]
  readonly questions: readonly FollowUp[]
}

const STR = { type: 'string' } as const
const STRS = { type: 'array', items: STR } as const

export const DRAFT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'summary',
    'colors',
    'headingFont',
    'bodyFont',
    'captionStyle',
    'wordsAlways',
    'neverWords',
    'voiceTone',
    'voiceSamples',
    'tagline',
    'cta',
    'introText',
    'outroText',
    'reasons',
    'couldNotDecide',
    'questions',
  ],
  properties: {
    summary: STR,
    colors: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'hex', 'role'],
        properties: {
          name: STR,
          hex: STR,
          role: { type: 'string', enum: ['primary', 'accent', 'background', 'text'] },
        },
      },
    },
    headingFont: STR,
    bodyFont: STR,
    captionStyle: { type: 'string', enum: [...CAPTION_STYLES, ''] },
    wordsAlways: STRS,
    neverWords: STRS,
    voiceTone: STRS,
    voiceSamples: STRS,
    tagline: STR,
    cta: STR,
    introText: STR,
    outroText: STR,
    reasons: {
      type: 'object',
      additionalProperties: false,
      required: ['colors', 'fonts', 'caption', 'voice', 'words', 'tagline'],
      properties: { colors: STR, fonts: STR, caption: STR, voice: STR, words: STR, tagline: STR },
    },
    couldNotDecide: STRS,
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'options'],
        properties: { question: STR, options: STRS },
      },
    },
  },
} as const

/** The agent's own notes: a long one ends at a word, with an ellipsis, never mid-word. */
function note(value: string, max: number): string {
  const trimmed = value.trim()
  if (trimmed.length <= max) return trimmed
  const cut = trimmed.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, '')}…`
}

function strings(value: unknown, max: number, each: number): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => note(item, each))
    .filter((item) => item.length > 0)
    .slice(0, max)
}

/** Read the model's draft. Anything malformed becomes empty, never invented. */
export function parseDraft(value: unknown): BrandDraft | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const kit = parseKit({
    colors: record.colors,
    headingFont: record.headingFont,
    bodyFont: record.bodyFont,
    captionStyle: record.captionStyle,
    wordsAlways: record.wordsAlways,
    voiceTone: record.voiceTone,
    voiceSamples: record.voiceSamples,
    tagline: record.tagline,
    cta: record.cta,
    introText: record.introText,
    outroText: record.outroText,
  })
  const reasonsRaw = record.reasons && typeof record.reasons === 'object' ? (record.reasons as Record<string, unknown>) : {}
  const reasons: Record<string, string> = {}
  for (const [key, reason] of Object.entries(reasonsRaw)) {
    if (typeof reason === 'string' && reason.trim()) reasons[key] = note(reason, 400)
  }
  const questions: FollowUp[] = Array.isArray(record.questions)
    ? record.questions
        .map((item, index) => {
          const question = item as Record<string, unknown>
          const text = typeof question?.question === 'string' ? note(question.question, 200) : ''
          return { id: `q${index + 1}`, question: text, options: strings(question?.options, 4, 60) }
        })
        .filter((question) => question.question.length > 0)
        .slice(0, 3)
    : []
  return {
    kit,
    neverWords: phrases(record.neverWords, 10),
    reasons,
    summary: typeof record.summary === 'string' ? note(record.summary, 500) : '',
    couldNotDecide: strings(record.couldNotDecide, 6, 300),
    questions,
  }
}

/** The draft as stored in brand_kits.draft (camelCase JSON, parsed back by parseDraft). */
export function draftJson(draft: BrandDraft): Record<string, unknown> {
  return {
    summary: draft.summary,
    colors: draft.kit.colors,
    headingFont: draft.kit.headingFont ?? '',
    bodyFont: draft.kit.bodyFont ?? '',
    captionStyle: draft.kit.captionStyle ?? '',
    wordsAlways: draft.kit.wordsAlways,
    neverWords: draft.neverWords,
    voiceTone: draft.kit.voiceTone,
    voiceSamples: draft.kit.voiceSamples,
    tagline: draft.kit.tagline ?? '',
    cta: draft.kit.cta ?? '',
    introText: draft.kit.introText ?? '',
    outroText: draft.kit.outroText ?? '',
    reasons: draft.reasons,
    couldNotDecide: draft.couldNotDecide,
    questions: draft.questions,
  }
}

export interface FollowUpAnswer {
  readonly question: string
  readonly answer: string
}

export function parseFollowUps(value: unknown): readonly FollowUpAnswer[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => item as Record<string, unknown>)
    .filter((item) => typeof item?.question === 'string' && typeof item?.answer === 'string' && item.answer.trim())
    .map((item) => ({ question: String(item.question).slice(0, 200), answer: String(item.answer).trim().slice(0, 300) }))
    .slice(-9)
}
