/**
 * Score a hook on five properties that strong hooks tend to share.
 *
 * Ported from Uplika's `skills/ig-reel/scripts/hookscore.py` (MIT, commit
 * `0f5475e`). See `./README.md` for the attribution and `./LICENSE` for the
 * licence text.
 *
 * ============================================================================
 * This is not a view prediction, and the port is stricter about that than the
 * original needed to be
 * ============================================================================
 *
 * Upstream says so in its own docstring, and gives the numbers: against 74
 * transcribed hooks it separated a real hook from a deliberately bad one well
 * (AUC 0.83), and separated one creator's hits from that same creator's misses
 * barely at all (AUC 0.56, where 0.50 is a coin flip).
 *
 * So it catches greetings, preambles, hooks with nothing concrete in them, and
 * hooks that take five seconds to say. **It cannot tell you which of two
 * decent hooks will travel**, and nothing that reads text can — that is
 * decided by the face, the edit, the audio and who the platform shows it to.
 *
 * Here that is a product rule rather than a caveat:
 *
 *   - Every output of this module is a **warning**. There is no pass, no fail
 *     and no prediction in the type.
 *   - It is **never** read by `lib/guarantee`. A hook that scores badly does
 *     not make a brief ineligible, and a hook that scores well does not make
 *     one eligible. `boundaries.test.ts` asserts the import graph, because a
 *     rule that lives only in a comment is one import away from being untrue.
 *   - Nothing here is shown to a customer as a number about their future.
 *     "This hook has no number in it" is a note a writer can act on; "this
 *     hook scores 72" invites a reading the evidence does not support.
 */

/** Words as they are spoken: `$18,000` is one word, not two. */
const WORD_RE = /[A-Za-z0-9$%'’-]+/g

const NUMBER_RE =
  /\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:%|k\b|x\b|hrs?\b|hours?\b|mins?\b|minutes?\b|days?\b|weeks?\b|months?\b|years?\b)?/gi

/** A capitalised word that is not the first one — a name, a place, a product. */
const PROPER_RE = /(?!^)\b[A-Z][a-z]{2,}\b/g

const HASHTAG_RE = /(?:^|\s)#\w+/

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}☀-➿]/u

/**
 * Spoken hooks say their numbers out loud.
 *
 * Upstream's note, kept because it is the reason the set looks arbitrary:
 * "zero dollars" and "twenty grand" are as concrete as `$0` and `$20,000`, and
 * counting only digits missed them. **"one" and "first" are deliberately
 * absent** — they are filler far more often than they are a quantity.
 */
const SPOKEN_NUMBERS = new Set([
  'zero', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'fifteen', 'twenty', 'thirty', 'forty', 'fifty',
  'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'million',
  'billion', 'dozen', 'half', 'twice', 'triple',
])

const MONEY_WORDS = new Set([
  'dollars', 'dollar', 'bucks', 'grand', 'percent', 'cents',
  'millionaire', 'billionaire', 'revenue', 'profit', 'salary', 'rent',
])

/** Words that put something on the line. None of these and it is a statement. */
const STAKES = new Set([
  'stop', 'never', 'wrong', 'mistake', 'mistakes', 'lost', 'lose', 'losing',
  'cost', 'costs', 'broke', 'broken', 'failed', 'failure', 'fail', 'nobody',
  'no', 'not', "don't", 'dont', "doesn't", "didn't", "can't", "won't",
  'quit', 'quitting', 'fired', 'deleted', 'delete', 'killed', 'kills', 'kill',
  'replaced', 'replaces', 'cut', 'beat', 'free', 'paid', 'charged', 'hired',
  'saved', 'first',
  'banned', 'illegal', 'worst', 'hate', 'hated', 'wasted', 'waste', 'scam',
  'lie', 'lied', 'lying', 'truth', 'secret', 'hidden', 'stole', 'stolen',
  'before', 'until', 'instead', 'but', 'except', 'unless', 'problem',
  'risk', 'danger', 'warning', 'regret', 'wish', 'should', "shouldn't",
  'still', 'already', 'only', 'without', 'versus', 'vs', 'actually',
])

/** Openers that spend the first second saying nothing. */
const WEAK_OPENERS = [
  'so', 'ok', 'okay', 'hey', 'hi', 'hello', 'guys', 'yo', 'alright',
  'welcome', 'today', 'basically', 'honestly', 'look', 'listen', 'um',
  'just', 'let', 'lets', "let's", 'i wanted', 'i want', 'one of',
  'have you', 'did you', 'do you', 'are you', 'in this', 'in today',
  'the thing', 'a lot', 'there is', 'there are', 'this is', 'it is',
  'as a', 'when it', "if you've", 'you know',
]

/** Imperatives that earn the front position. */
const IMPERATIVES = new Set([
  'stop', 'steal', 'copy', 'delete', 'try', 'watch', 'read', 'save',
  'use', 'build', 'make', 'write', 'send', 'take', 'start', 'quit',
  'never', 'always', "don't", 'dont', 'do', 'put', 'run', 'check',
])

interface Dealbreaker {
  readonly test: RegExp
  readonly message: string
}

const DEALBREAKERS: readonly Dealbreaker[] = [
  {
    test: /^\s*(?:stop scrolling|don'?t scroll)/i,
    message: 'Opens with "stop scrolling". Asking for attention proves you have not earned it.',
  },
  {
    test: /\b(?:in (?:this|today'?s) (?:video|reel)|i'?m going to show you|i'?ll show you how)\b/i,
    message: 'Video preamble. Delete it and open on the payoff.',
  },
  {
    test: /^\s*(?:hey |hi |what'?s up |welcome )/i,
    message: 'Greeting. Nobody came to the feed to be greeted.',
  },
  { test: HASHTAG_RE, message: 'Hashtag in the hook. Hashtags belong at the bottom of the caption, if anywhere.' },
  {
    test: EMOJI_RE,
    message:
      'Emoji in the hook. On-screen text at hook size has room for words or for an emoji, not both.',
  },
]

export const HOOK_CHECKS = ['LENGTH', 'SPECIFICITY', 'STAKES', 'FRONTLOAD', 'ADDRESS'] as const

export type HookCheck = (typeof HOOK_CHECKS)[number]

export interface HookCheckResult {
  /** 0–100, where higher is better. **Not** a probability of anything. */
  readonly score: number
  readonly detail: string
}

export interface HookWarnings {
  readonly checks: Readonly<Record<HookCheck, HookCheckResult>>
  /** The property to fix first. */
  readonly weakest: HookCheck
  /** Things wrong enough to be worth saying on their own. */
  readonly dealbreakers: readonly string[]
  /**
   * The combined number, kept internal to the module's own ranking.
   *
   * Deliberately **not** called a grade or a prediction. It exists so a batch
   * of candidate hooks can be put in an order; it is not a claim about any one
   * of them.
   */
  readonly combined: number
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function words(text: string): readonly string[] {
  // Strip the thousands separator first so "$18,000" survives as one token.
  return text.replace(/(?<=\d),(?=\d)/g, '').match(WORD_RE) ?? []
}

function lower(text: string): readonly string[] {
  return words(text).map((word) => word.toLowerCase().replace(/^['’]+|['’]+$/g, ''))
}

/** A hook has to land before the thumb moves. Roughly two seconds. */
function checkLength(text: string): HookCheckResult {
  const found = words(text)
  const n = found.length
  const seconds = n / 2.75 // ~165 words a minute, spoken
  const chars = text.trim().length

  let score: number
  if (n >= 5 && n <= 12) score = 100
  else if (n < 5) score = clamp(100 - (5 - n) * 20)
  else score = clamp(100 - (n - 12) * 11)

  if (chars > 60) score -= 12 // two lines of big on-screen text

  return {
    score: clamp(score),
    detail: `${n} words, ${chars} chars, ~${seconds.toFixed(1)}s spoken (want 5-12 words)`,
  }
}

/** One concrete thing beats three abstract ones. */
function checkSpecificity(text: string): HookCheckResult {
  const numbers = (text.match(NUMBER_RE) ?? []).map((n) => n.trim()).filter((n) => n !== '')
  const propers = [...new Set(text.match(PROPER_RE) ?? [])]
  const spoken = lower(text).filter((word) => SPOKEN_NUMBERS.has(word) || MONEY_WORDS.has(word))

  const hits = numbers.length + propers.length + spoken.length
  const score = hits === 0 ? 15 : clamp(45 + hits * 30)
  const found = [...numbers.slice(0, 2), ...propers.sort().slice(0, 2), ...spoken.slice(0, 2)].join(', ')

  return {
    score,
    detail:
      `${hits} concrete marker(s)` +
      (found ? `: ${found}` : ' - no number, no name, nothing checkable'),
  }
}

/** Tension, cost, negation — something the viewer might lose. */
function checkStakes(text: string): HookCheckResult {
  const markers = [...new Set(lower(text).filter((word) => STAKES.has(word)))].sort()
  if (/\$\s?\d/.test(text)) markers.push('a price')

  const n = markers.length
  const score = n === 0 ? 20 : n === 1 ? 70 : 100

  return {
    score: clamp(score),
    detail:
      `${n} tension marker(s)` +
      (markers.length > 0
        ? `: ${markers.slice(0, 4).join(', ')}`
        : ' - nothing is at stake in this line'),
  }
}

/** The interesting word cannot be in position nine. */
function checkFrontload(text: string): HookCheckResult {
  const found = words(text)
  if (found.length === 0) return { score: 0, detail: 'empty' }

  const low = lower(text)
  const opener = low.slice(0, 2).join(' ')

  let penalty = 0
  let weakOpener: string | null = null
  for (const weak of WEAK_OPENERS) {
    if (opener.startsWith(weak) || low[0] === weak) {
      penalty = 30
      weakOpener = weak
      break
    }
  }

  let payload: number | null = null
  for (let index = 0; index < low.length; index += 1) {
    const token = low[index] ?? ''
    const raw = found[index] ?? ''
    const isNumber = new RegExp(NUMBER_RE.source, 'i').test(raw)
    const isProper = index > 0 && /^[A-Z][a-z]{2,}$/.test(raw)
    if (STAKES.has(token) || SPOKEN_NUMBERS.has(token) || MONEY_WORDS.has(token) || isNumber || isProper) {
      payload = index
      break
    }
  }

  let base: number
  let where: string
  if (payload === null) {
    base = 30
    where = 'no payload word anywhere in the line'
  } else if (payload <= 3) {
    base = 100
    where = `payload at word ${payload + 1}`
  } else if (payload <= 6) {
    base = 70
    where = `payload at word ${payload + 1}, could move forward`
  } else {
    base = 40
    where = `payload at word ${payload + 1}, too late`
  }

  return {
    score: clamp(base - penalty),
    detail: where + (weakOpener ? `; weak opener "${weakOpener}"` : ''),
  }
}

/** Aimed at one viewer, or floating in the air. */
function checkAddress(text: string): HookCheckResult {
  const low = text.toLowerCase()
  const first = lower(text)[0] ?? ''

  if (/\b(you|your|you're|youre|yourself)\b/.test(low)) {
    return { score: 100, detail: 'speaks to the viewer' }
  }
  if (IMPERATIVES.has(first)) {
    return { score: 90, detail: `imperative opener ("${first}")` }
  }
  if (/\b(i|my|me|we|our)\b/.test(low)) {
    return { score: 70, detail: 'first person, no viewer named' }
  }
  return { score: 35, detail: 'third person, nobody in the room' }
}

/**
 * Score one hook.
 *
 * The combined number follows upstream: the mean, weighted 60/40 against the
 * *worst* property, minus fifteen a dealbreaker. One bad property is enough
 * for the thumb to keep moving, so an average alone would flatter a hook with
 * a fatal flaw and four good ones.
 */
export function scoreHook(text: string): HookWarnings {
  const checks: Record<HookCheck, HookCheckResult> = {
    LENGTH: checkLength(text),
    SPECIFICITY: checkSpecificity(text),
    STAKES: checkStakes(text),
    FRONTLOAD: checkFrontload(text),
    ADDRESS: checkAddress(text),
  }

  const dealbreakers = DEALBREAKERS.filter((rule) => rule.test.test(text)).map((rule) => rule.message)
  const scores = HOOK_CHECKS.map((name) => checks[name].score)
  const mean = scores.reduce((total, score) => total + score, 0) / scores.length
  const combined = clamp(mean * 0.6 + Math.min(...scores) * 0.4 - dealbreakers.length * 15)

  const weakest = HOOK_CHECKS.reduce((worst, name) =>
    checks[name].score < checks[worst].score ? name : worst,
  )

  return { checks, weakest, dealbreakers, combined }
}

export interface HookNote {
  /** Which property the note is about, or `null` for a dealbreaker. */
  readonly check: HookCheck | null
  readonly message: string
}

/**
 * The warnings a writer should see, and nothing else.
 *
 * This is the function the product calls. It returns **sentences about the
 * text**, never a score and never a verdict: a number on screen is read as a
 * prediction however it is labelled, and the measurement behind it does not
 * support one.
 *
 * An empty array means nothing stood out. It does not mean the hook is good.
 */
export function hookWarnings(text: string): readonly HookNote[] {
  if (text.trim() === '') return []

  const { checks, dealbreakers } = scoreHook(text)
  const notes: HookNote[] = dealbreakers.map((message) => ({ check: null, message }))

  // One note per property that is genuinely weak, phrased as the thing to fix.
  // The threshold is upstream's own "weakest property" cut rather than a new
  // number invented here.
  for (const name of HOOK_CHECKS) {
    if (checks[name].score >= 55) continue
    notes.push({ check: name, message: `${name.toLowerCase()}: ${checks[name].detail}` })
  }

  return notes
}

/**
 * Put candidate hooks in an order, best first.
 *
 * Stable: equal hooks keep the order they were given in, so a writer's own
 * preference is not silently reshuffled by a tie.
 */
export function rankHooks(hooks: readonly string[]): readonly { text: string; warnings: HookWarnings }[] {
  return hooks
    .map((text, index) => ({ text, warnings: scoreHook(text), index }))
    .sort((a, b) => b.warnings.combined - a.warnings.combined || a.index - b.index)
    .map(({ text, warnings }) => ({ text, warnings }))
}
