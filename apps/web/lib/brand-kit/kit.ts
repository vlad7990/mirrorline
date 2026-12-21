/**
 * The brand kit (D219): what is stored, and how complete it is.
 *
 * Every field may be empty, and empty means "not told yet". Nothing here
 * falls back to the demo account's mock — that fallback is what put one
 * coach's colours on every client's page.
 */

import type { ClientProfile } from '../workspace/client-profile'

export const CAPTION_STYLES = ['bold-highlight', 'editorial-serif', 'clean-minimal'] as const
export type CaptionStyle = (typeof CAPTION_STYLES)[number]

export const CAPTION_LABEL: Record<CaptionStyle, string> = {
  'bold-highlight': 'Bold highlight',
  'editorial-serif': 'Editorial serif',
  'clean-minimal': 'Clean minimal',
}

export type ColorRole = 'primary' | 'accent' | 'background' | 'text'

export interface BrandColor {
  readonly name: string
  readonly hex: string
  readonly role: ColorRole
}

export interface BrandKit {
  readonly colors: readonly BrandColor[]
  readonly headingFont: string | null
  readonly bodyFont: string | null
  readonly captionStyle: CaptionStyle | null
  readonly wordsAlways: readonly string[]
  readonly voiceTone: readonly string[]
  readonly voiceSamples: readonly string[]
  readonly tagline: string | null
  readonly cta: string | null
  readonly introText: string | null
  readonly outroText: string | null
}

export const EMPTY_KIT: BrandKit = {
  colors: [],
  headingFont: null,
  bodyFont: null,
  captionStyle: null,
  wordsAlways: [],
  voiceTone: [],
  voiceSamples: [],
  tagline: null,
  cta: null,
  introText: null,
  outroText: null,
}

const HEX = /^#[0-9a-f]{6}$/i
const ROLES: readonly ColorRole[] = ['primary', 'accent', 'background', 'text']

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().slice(0, max)
  return trimmed.length > 0 ? trimmed : null
}

function list(value: unknown, max: number, each: number): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => text(item, each))
    .filter((item): item is string => item !== null)
    .slice(0, max)
}

/** Longest word or phrase a kit holds. */
export const MAX_PHRASE = 80

/**
 * Words the videos must say or avoid, whole or not at all. Half a phrase is
 * not the client's phrase: the first live draft offered "The intelligence
 * inside the vehicle. Res" as something to always say.
 */
export function phrases(value: unknown, max: number): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= MAX_PHRASE)
    .slice(0, max)
}

export function parseColors(value: unknown): readonly BrandColor[] {
  if (!Array.isArray(value)) return []
  const out: BrandColor[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const hex = typeof record.hex === 'string' ? record.hex.trim() : ''
    if (!HEX.test(hex)) continue
    const role = ROLES.includes(record.role as ColorRole) ? (record.role as ColorRole) : 'accent'
    out.push({ name: text(record.name, 40) ?? hex.toUpperCase(), hex: hex.toUpperCase(), role })
  }
  return out.slice(0, 6)
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast between two #RRGGBB colours, 1 to 21. */
export function contrast(first: string, second: string): number {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/**
 * Text that can be read on a brand colour: the wanted colour when it reaches
 * 4.5:1, otherwise white or black, whichever reads better. One of those two
 * always passes, so no palette can make the words disappear.
 */
export function readableOn(background: string, wanted: string): string {
  if (contrast(background, wanted) >= 4.5) return wanted
  return contrast(background, '#FFFFFF') >= contrast(background, '#000000') ? '#FFFFFF' : '#000000'
}

/** A stored row, or anything shaped like the agent's draft, read defensively. */
export function parseKit(row: Record<string, unknown> | null | undefined): BrandKit {
  if (!row) return EMPTY_KIT
  const style = row.caption_style ?? row.captionStyle
  return {
    colors: parseColors(row.colors),
    headingFont: text(row.heading_font ?? row.headingFont, 60),
    bodyFont: text(row.body_font ?? row.bodyFont, 60),
    captionStyle: CAPTION_STYLES.includes(style as CaptionStyle) ? (style as CaptionStyle) : null,
    wordsAlways: phrases(row.words_always ?? row.wordsAlways, 12),
    voiceTone: list(row.voice_tone ?? row.voiceTone, 5, 30),
    voiceSamples: list(row.voice_samples ?? row.voiceSamples, 3, 200),
    tagline: text(row.tagline, 120),
    cta: text(row.cta, 120),
    introText: text(row.intro_text ?? row.introText, 120),
    outroText: text(row.outro_text ?? row.outroText, 120),
  }
}

/** Who reads each piece — the "used by" line on the health card. */
export type KitPiece =
  | 'logo'
  | 'name'
  | 'colors'
  | 'caption'
  | 'fonts'
  | 'voice'
  | 'always'
  | 'never'
  | 'services'
  | 'method'

export interface PieceStatus {
  readonly piece: KitPiece
  readonly label: string
  readonly done: boolean
  readonly usedBy: string
}

export function kitHealth(input: {
  readonly kit: BrandKit
  readonly profile: ClientProfile
  readonly hasLogo: boolean
}): { readonly pieces: readonly PieceStatus[]; readonly percent: number } {
  const { kit, profile, hasLogo } = input
  const pieces: PieceStatus[] = [
    { piece: 'name', label: 'Business name', done: profile.brandName !== null, usedBy: 'Remake Producer, Compliance' },
    { piece: 'method', label: 'How you work and talk', done: profile.method !== null, usedBy: 'Remake Producer' },
    { piece: 'services', label: 'Services and prices', done: profile.services.length > 0, usedBy: 'Remake Producer, Compliance' },
    { piece: 'never', label: 'Words to never use', done: profile.avoid.length > 0, usedBy: 'Compliance, Remake Producer' },
    { piece: 'logo', label: 'Logo', done: hasLogo, usedBy: 'Multiplier' },
    { piece: 'colors', label: 'Colours', done: kit.colors.length > 0, usedBy: 'Multiplier' },
    { piece: 'caption', label: 'Caption style', done: kit.captionStyle !== null, usedBy: 'Multiplier' },
    { piece: 'fonts', label: 'Fonts', done: kit.headingFont !== null || kit.bodyFont !== null, usedBy: 'Multiplier' },
    { piece: 'voice', label: 'Brand voice', done: kit.voiceTone.length > 0, usedBy: 'Remake Producer' },
    { piece: 'always', label: 'Words to always use', done: kit.wordsAlways.length > 0, usedBy: 'Remake Producer' },
  ]
  const done = pieces.filter((piece) => piece.done).length
  return { pieces, percent: Math.round((done / pieces.length) * 100) }
}

/**
 * Our own rules, which apply to every account and which no kit can remove
 * (non-negotiables 4, 5 and 7). Shown as locked chips beside the client's own
 * never-say list; the Compliance check enforces them in `brand-objective.ts`.
 */
export const LOCKED_RULES: readonly string[] = [
  'No guaranteed results',
  'No "zero" anything',
  'No fake reviews or ratings',
  'No badges or certifications you do not hold',
  'AI scenes always labelled',
  'No face swaps',
]
