/**
 * Turn a script into a timed beat sheet, and warn about the four things that
 * kill a short video in the edit.
 *
 * Ported from Uplika's `skills/ig-reel/scripts/beats.py` (MIT, commit
 * `0f5475e`). See `./README.md` for attribution and `./LICENSE` for the text.
 *
 * ## Not to be confused with `services/pipeline/src/pipeline/beats.py`
 *
 * That one aligns an approved script against rendered audio, and it decides
 * where cuts land. This one reads text nobody has recorded yet and estimates
 * how long it will take to say. Same word, opposite ends of the pipeline, and
 * they must not be wired to each other: an estimate from a word count has no
 * business moving a cut.
 *
 * ## Estimates, and the honest size of the error
 *
 * Durations come from a word count at a speaking rate. Upstream's own note:
 * close enough to plan an edit, not a substitute for recording it. Most people
 * land between 150 and 200 words a minute and the default is 165, so a script
 * read by somebody fast is a sheet that is wrong by a fifth.
 *
 * Which is why every output here is a **warning**, never a gate. A beat sheet
 * saying 34 seconds is not a fact about a video that does not exist, and
 * `lib/guarantee` never reads this module — `boundaries.test.ts` asserts it.
 */

const WORD_RE = /[A-Za-z0-9$%'’-]+/g
const SENTENCE_RE = /[^.!?]+[.!?]*/g

/** A number, a price or a name — something a viewer can check. */
const CONCRETE_RE = /\$\s?\d|\b\d[\d,.]*\b|(?!^)\b[A-Z][a-z]{2,}\b/gm

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'of', 'to', 'in', 'on', 'for',
  'with', 'that', 'this', 'it', 'is', 'are', 'was', 'were', 'be', 'been',
  'you', 'your', 'i', 'my', 'me', 'we', 'our', 'they', 'them', 'he', 'she',
  'so', 'just', 'not', 'no', 'do', 'did', 'does', 'have', 'has', 'had',
  'will', 'can', 'at', 'as', 'by', 'from', 'out', 'up', 'off', 'one', 'all',
])

/** Seconds. Past this, the thumb has already decided. */
export const HOOK_WINDOW_SECONDS = 3

/** Seconds on one idea with nothing changing on screen. */
export const MAX_BEAT_SECONDS = 4

/** Beats in a row with nothing checkable in them. */
export const ABSTRACT_RUN = 3

/** The default speaking rate, in words a minute. */
export const DEFAULT_WPM = 165

export type BeatLabel = 'HOOK' | 'HOOK/CTA' | 'MID' | 'CTA' | ''

export interface Beat {
  readonly n: number
  readonly startSeconds: number
  readonly durationSeconds: number
  readonly words: number
  readonly text: string
  /** How many checkable things are in this beat. */
  readonly concrete: number
  readonly label: BeatLabel
  readonly flags: readonly string[]
}

export interface BeatSheet {
  readonly wpm: number
  readonly targetSeconds: number | null
  readonly totalSeconds: number
  readonly totalWords: number
  readonly beats: readonly Beat[]
  /** Advice, in sentences. Never a pass or a fail. */
  readonly notes: readonly string[]
}

function words(text: string): readonly string[] {
  return text.replace(/(?<=\d),(?=\d)/g, '').match(WORD_RE) ?? []
}

/** Put the thousands separator back, for a note a person reads. */
function pretty(token: string): string {
  return token.replace(/(\d)(?=(\d{3})+$)/g, '$1,')
}

function countConcrete(text: string): number {
  return (text.match(CONCRETE_RE) ?? []).length
}

/**
 * One line is one beat, unless a line is too long to be one.
 *
 * A paragraph is split at sentence ends rather than mid-clause, so the
 * timings mean something; upstream's reasoning, and the report says a line
 * was split rather than pretending it arrived that way.
 */
function splitBeats(raw: string, wps: number): readonly string[] {
  const beats: string[] = []

  for (const line of raw.split('\n').map((entry) => entry.trim())) {
    if (line === '') continue

    if (words(line).length / wps <= MAX_BEAT_SECONDS * 1.5) {
      beats.push(line)
      continue
    }

    const parts = (line.match(SENTENCE_RE) ?? []).map((part) => part.trim()).filter((p) => p !== '')
    let buffer = ''
    for (const part of parts) {
      const candidate = `${buffer} ${part}`.trim()
      if (buffer !== '' && words(candidate).length / wps > MAX_BEAT_SECONDS) {
        beats.push(buffer)
        buffer = part
      } else {
        buffer = candidate
      }
    }
    if (buffer !== '') beats.push(buffer)
  }

  return beats
}

export interface BeatSheetOptions {
  readonly wpm?: number
  readonly targetSeconds?: number | null
}

/** Build the sheet. Returns `null` for a script with nothing in it. */
export function beatSheet(raw: string, options: BeatSheetOptions = {}): BeatSheet | null {
  const wpm = options.wpm ?? DEFAULT_WPM
  const targetSeconds = options.targetSeconds ?? null
  const wps = wpm / 60

  const texts = splitBeats(raw, wps)
  if (texts.length === 0) return null

  let clock = 0
  const rows = texts.map((text, index) => {
    const n = words(text).length
    const durationSeconds = n / wps
    const beat = {
      n: index + 1,
      startSeconds: Math.round(clock * 100) / 100,
      durationSeconds: Math.round(durationSeconds * 100) / 100,
      words: n,
      text,
      concrete: countConcrete(text),
      label: '' as BeatLabel,
      flags: [] as string[],
    }
    clock += durationSeconds
    return beat
  })

  const totalSeconds = clock

  // The structural positions a short video is actually built around.
  for (const row of rows) {
    if (row.n === 1 || row.startSeconds + row.durationSeconds <= HOOK_WINDOW_SECONDS) {
      row.label = 'HOOK'
    }
  }
  const last = rows[rows.length - 1]
  if (last) last.label = last.label === 'HOOK' ? 'HOOK/CTA' : 'CTA'
  const half = totalSeconds / 2
  for (const row of rows) {
    if (row.label === '' && row.startSeconds <= half && half < row.startSeconds + row.durationSeconds) {
      row.label = 'MID'
    }
  }

  const notes: string[] = []
  const first = rows[0]

  if (first && first.durationSeconds > HOOK_WINDOW_SECONDS) {
    first.flags.push(`hook runs ${first.durationSeconds.toFixed(1)}s, past the ${HOOK_WINDOW_SECONDS}s mark`)
    notes.push(
      `Beat 1 takes ${first.durationSeconds.toFixed(1)}s to say. Cut it to ` +
        `${Math.floor(HOOK_WINDOW_SECONDS * wps)} words or fewer, or the hook lands after the ` +
        'decision has been made.',
    )
  }
  if (first && first.concrete === 0) {
    notes.push(
      'Beat 1 has no number and no name in it. Hooks without something checkable are the ones ' +
        'that get scrolled.',
    )
  }

  for (const row of rows) {
    if (row.durationSeconds > MAX_BEAT_SECONDS) {
      row.flags.push(`${row.durationSeconds.toFixed(1)}s on one beat`)
    }
  }
  const longBeats = rows.filter((row) => row.durationSeconds > MAX_BEAT_SECONDS).map((row) => row.n)
  if (longBeats.length > 0) {
    notes.push(
      `Beat(s) ${longBeats.join(', ')} run past ${MAX_BEAT_SECONDS}s. Either split the line or ` +
        'change what is on screen inside it. A static frame is where people leave.',
    )
  }

  let run = 0
  let runStart: number | null = null
  for (const row of rows) {
    if (row.concrete === 0) {
      run += 1
      runStart = runStart ?? row.n
      if (run === ABSTRACT_RUN) {
        notes.push(
          `Beats ${runStart}-${row.n} have nothing concrete in them. Put a number, a name or a ` +
            'price in one of them.',
        )
      }
    } else {
      run = 0
      runStart = null
    }
  }

  // Does the last line hand the viewer back to the first one?
  if (first && last) {
    const firstWords = new Set(
      words(first.text).map((w) => w.toLowerCase()).filter((w) => !STOPWORDS.has(w)),
    )
    const lastWords = new Set(
      words(last.text).map((w) => w.toLowerCase()).filter((w) => !STOPWORDS.has(w)),
    )
    const loop = [...firstWords].filter((word) => lastWords.has(word)).map(pretty).sort()

    notes.push(
      loop.length > 0
        ? `Loops: the last beat repeats "${loop.slice(0, 3).join(', ')}" from the hook. ` +
            'Second watches are free reach.'
        : 'No loop. The last beat shares no word with the hook, so the video ends flat. ' +
            'Echoing one word from beat 1 is the cheapest replay you get.',
    )
  }

  if (targetSeconds !== null) {
    const delta = totalSeconds - targetSeconds
    if (Math.abs(delta) <= targetSeconds * 0.1) {
      notes.push(`Length is on target (${totalSeconds.toFixed(1)}s against ${targetSeconds}s).`)
    } else if (delta > 0) {
      notes.push(`${delta.toFixed(1)}s over target. Cut about ${Math.floor(delta * wps)} words.`)
    } else {
      notes.push(
        `${(-delta).toFixed(1)}s under target. Either add ${Math.floor(-delta * wps)} words or ` +
          'shoot it short. Short is usually right.',
      )
    }
  }

  return {
    wpm,
    targetSeconds,
    totalSeconds: Math.round(totalSeconds * 100) / 100,
    totalWords: rows.reduce((total, row) => total + row.words, 0),
    beats: rows,
    notes,
  }
}

/**
 * Just the warnings, for a surface that shows notes beside a brief.
 *
 * Separate from `beatSheet` so a caller that only wants the advice cannot
 * accidentally start treating the estimated timings as measurements.
 */
export function beatWarnings(raw: string, options: BeatSheetOptions = {}): readonly string[] {
  return beatSheet(raw, options)?.notes ?? []
}
