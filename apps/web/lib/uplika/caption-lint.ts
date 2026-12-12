/**
 * Lint a caption, and show what the feed shows before the "... more".
 *
 * Ported from Uplika's `skills/ig-caption/scripts/caption.py` (MIT, commit
 * `0f5475e`). See `./README.md` for attribution and `./LICENSE`.
 *
 * ## Editorial QA, like `humanize.ts`
 *
 * For captions **we** write before a person publishes them. It is not wired
 * into the client script path and `lib/guarantee` never reads it: a caption
 * with four hashtags instead of five is a note for a writer, not a reason a
 * brief does or does not qualify.
 *
 * ## The 125-character cut is an approximation, and the report says so
 *
 * Instagram shows roughly 125 characters in the feed and hides the rest. The
 * real number moves with the device, the font size and where the line breaks
 * fall — which is the reason to leave a margin rather than engineer a caption
 * that ends exactly at 125.
 */

/** Instagram's hard caption limit. */
export const CAPTION_LIMIT = 2200

/** Roughly where the feed cuts to "... more". */
export const TRUNCATE_AT = 125

/**
 * Instagram's cap per post or reel since 18 December 2025, down from 30.
 *
 * From the @Creators account: "using fewer (up to 5) more targeted hashtags,
 * rather than many generic ones, can improve both your content's performance
 * and people's experience".
 */
export const HASHTAG_LIMIT = 5

const HASHTAG_RE = /(?:^|\s)(#[A-Za-z0-9_]+)/g
const MENTION_RE = /(?:^|\s)(@[A-Za-z0-9_.]+)/g
const LINK_RE = /https?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+\.(?:com|co|io|net|org|ai|app)\/\S*/gi
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}☀-➿←-⇿️]/gu
const CONCRETE_RE = /\$\s?\d|\b\d[\d,.]*\b|(?!^)\b[A-Z][a-z]{2,}\b/gm

interface Ask {
  readonly test: RegExp
  readonly name: string
}

const ASKS: readonly Ask[] = [
  { test: /\bcomment (?:the word |")?[A-Z0-9]{2,}\b/i, name: 'comment a keyword' },
  { test: /\b(?:dm|message) me\b/i, name: 'DM me' },
  { test: /\bsave (?:this|it)\b/i, name: 'save this' },
  { test: /\bshare (?:this|it)\b/i, name: 'share this' },
  { test: /\bfollow (?:me|for)\b/i, name: 'follow' },
  { test: /\blink in (?:my )?bio\b/i, name: 'link in bio' },
  { test: /\b(?:swipe|tap) (?:through|left|right|for|to)\b/i, name: 'swipe or tap' },
  { test: /\btell me\b|\bwhat would you\b|\bwhich one\b/i, name: 'answer a question' },
]

/** Tags that describe nothing. */
const FILLER_TAGS = new Set([
  '#viral', '#fyp', '#explore', '#explorepage', '#foryou', '#foryoupage',
  '#trending', '#instagood', '#love', '#follow', '#like4like', '#reels',
  '#reelsinstagram', '#viralreels', '#instadaily',
])

export type CaptionStatus = 'PASS' | 'WARN' | 'FAIL'

export interface CaptionCheck {
  readonly check: string
  readonly status: CaptionStatus
  readonly detail: string
}

export interface CaptionLint {
  readonly characters: number
  readonly limit: number
  readonly truncateAt: number
  /** What the feed shows. Instagram cuts mid-word, so this does too. */
  readonly visible: string
  readonly truncated: boolean
  readonly firstLineChars: number
  readonly hashtags: readonly string[]
  readonly mentions: readonly string[]
  readonly links: readonly string[]
  readonly emoji: number
  readonly asks: readonly string[]
  readonly checks: readonly CaptionCheck[]
  /** `FIX` on any failure, `REVIEW` on any warning, else `READY`. */
  readonly verdict: 'FIX' | 'REVIEW' | 'READY'
}

export interface CaptionLintOptions {
  readonly truncateAt?: number
  /** Terms the caption is meant to contain, checked case-insensitively. */
  readonly keywords?: readonly string[]
}

function matchAll(text: string, pattern: RegExp, group = 0): readonly string[] {
  return [...text.matchAll(new RegExp(pattern.source, pattern.flags))].map((m) => m[group] ?? '')
}

export function lintCaption(raw: string, options: CaptionLintOptions = {}): CaptionLint {
  const cut = options.truncateAt ?? TRUNCATE_AT
  const keywords = (options.keywords ?? []).map((k) => k.trim()).filter((k) => k !== '')

  const stripped = raw.trim()
  const characters = stripped.length
  const firstLine = (stripped.split('\n')[0] ?? '').trim()

  const hashtags = matchAll(stripped, HASHTAG_RE, 1)
  const mentions = matchAll(stripped, MENTION_RE, 1)
  const links = matchAll(stripped, LINK_RE)
  const emoji = matchAll(stripped, EMOJI_RE)

  const visible = characters <= cut ? stripped : stripped.slice(0, cut)
  const truncated = characters > cut

  const asks = ASKS.filter((ask) => ask.test.test(stripped)).map((ask) => ask.name)
  const filler = hashtags.filter((tag) => FILLER_TAGS.has(tag.toLowerCase()))

  const checks: CaptionCheck[] = []
  const add = (check: string, status: CaptionStatus, detail: string) =>
    checks.push({ check, status, detail })

  add(
    'LENGTH',
    characters > CAPTION_LIMIT ? 'FAIL' : 'PASS',
    `${characters} / ${CAPTION_LIMIT} characters` +
      (characters > CAPTION_LIMIT ? `, ${characters - CAPTION_LIMIT} over the limit` : ''),
  )

  if (firstLine === '') {
    add('FIRST LINE', 'FAIL', 'the caption opens on a blank line')
  } else if (firstLine.startsWith('#') || firstLine.startsWith('@')) {
    add(
      'FIRST LINE',
      'FAIL',
      'opens on a hashtag or a mention, which is the one position worth a sentence',
    )
  } else if (firstLine.length > cut) {
    add(
      'FIRST LINE',
      'WARN',
      `${firstLine.length} characters, so it gets cut at ${cut} mid-thought. Fine if the cut is ` +
        'a cliffhanger, bad if it is a subordinate clause',
    )
  } else {
    add('FIRST LINE', 'PASS', `${firstLine.length} characters, lands whole`)
  }

  const concreteInWindow = matchAll(visible, CONCRETE_RE)
  add(
    'HOOK IS CONCRETE',
    concreteInWindow.length > 0 ? 'PASS' : 'WARN',
    `${concreteInWindow.length} number(s) or name(s) in the visible window` +
      (concreteInWindow.length > 0 ? '' : ' - nothing checkable before the tap'),
  )

  if (hashtags.length > HASHTAG_LIMIT) {
    add(
      'HASHTAGS',
      'FAIL',
      `${hashtags.length} tags, over Instagram's cap of ${HASHTAG_LIMIT}. Tags past the fifth do ` +
        'not count and the block reads as old',
    )
  } else if (hashtags.length === HASHTAG_LIMIT && filler.length > 0) {
    add(
      'HASHTAGS',
      'WARN',
      `${hashtags.length} tags, at the cap, and ${filler.length} of them generic. Spend the five ` +
        'on topics',
    )
  } else if (filler.length > 0) {
    add(
      'HASHTAGS',
      'WARN',
      `${hashtags.length} tags, ${filler.length} of them generic (${filler.slice(0, 3).join(', ')}). ` +
        'Those describe nothing',
    )
  } else {
    add('HASHTAGS', 'PASS', `${hashtags.length} tag(s)` + (hashtags.length > 0 ? `: ${hashtags.join(' ')}` : ''))
  }

  if (hashtags.length === 0) {
    add('TAG PLACEMENT', 'PASS', 'no tags to place')
  } else if (hashtags.some((tag) => visible.includes(tag))) {
    add('TAG PLACEMENT', 'WARN', 'a hashtag is inside the visible window, spending feed space on a label')
  } else {
    add('TAG PLACEMENT', 'PASS', 'tags are below the fold')
  }

  add(
    'LINKS',
    links.length > 0 ? 'WARN' : 'PASS',
    links.length > 0
      ? `${links.length} link(s) in the caption, and captions are not clickable. Move it to the ` +
          'bio or the DM'
      : 'no dead links in the body',
  )

  if (asks.length === 1) {
    add('ONE ASK', 'PASS', `one call to action: ${asks[0]}`)
  } else if (asks.length === 0) {
    add('ONE ASK', 'WARN', 'no call to action. Decide what this post is for')
  } else {
    add('ONE ASK', 'WARN', `${asks.length} asks (${asks.join(', ')}). Two asks is the same as none`)
  }

  const density = (emoji.length * 100) / Math.max(characters, 1)
  add(
    'EMOJI',
    density > 4 ? 'WARN' : 'PASS',
    `${emoji.length} emoji, ${density.toFixed(1)} per 100 characters` +
      (density > 4 ? ' - reads as decoration' : ''),
  )

  if (keywords.length > 0) {
    const low = stripped.toLowerCase()
    const present = keywords.filter((k) => low.includes(k.toLowerCase()))
    const missing = keywords.filter((k) => !low.includes(k.toLowerCase()))
    const inWindow = present.filter((k) => visible.toLowerCase().includes(k.toLowerCase()))
    const status: CaptionStatus = missing.length === 0 ? 'PASS' : present.length > 0 ? 'WARN' : 'FAIL'

    add(
      'SEARCH TERMS',
      status,
      `${present.length}/${keywords.length} present` +
        (present.length > 0 ? `, ${inWindow.length} in the visible window` : '') +
        (missing.length > 0 ? `. Missing: ${missing.join(', ')}` : ''),
    )
  }

  const fails = checks.filter((check) => check.status === 'FAIL').length
  const warns = checks.filter((check) => check.status === 'WARN').length

  return {
    characters,
    limit: CAPTION_LIMIT,
    truncateAt: cut,
    visible,
    truncated,
    firstLineChars: firstLine.length,
    hashtags,
    mentions,
    links,
    emoji: emoji.length,
    asks,
    checks,
    verdict: fails > 0 ? 'FIX' : warns > 0 ? 'REVIEW' : 'READY',
  }
}
