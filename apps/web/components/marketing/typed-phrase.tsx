'use client'

/**
 * The hero's second line, cycling through its phrases.
 *
 * docs/design/handoff-v4 §Home typed and deleted each phrase a character at a
 * time. Since D176 each phrase is swapped whole, so the headline is never a
 * fragment; the name is kept so the hero's import does not churn.
 *
 * Two things this gets right that a naive version does not.
 *
 * **It is not read aloud letter by letter.** The animated text is
 * `aria-hidden`, and a visually hidden sibling carries the full first phrase
 * as static text. A screen reader gets one clean sentence; without this it
 * would hear every phrase announced as the node changes.
 *
 * **It stops entirely under `prefers-reduced-motion`.** Not slower — stopped,
 * showing the first phrase. The preference exists partly for vestibular
 * disorders and partly for people who cannot read moving text, and a faster
 * flicker serves neither.
 */

import * as React from 'react'

/**
 * How long each phrase is held, whole, before the next replaces it.
 *
 * It used to type and delete letter by letter, which meant that for about a
 * third of every cycle the hero headline read as a fragment ("every day" was
 * "ev" in the owner's review screenshot). The phrase now swaps whole (D176),
 * so every frame of the headline is a sentence.
 */
const HOLD_MS = 3200

export interface TypedPhraseProps {
  readonly phrases: readonly string[]
  readonly className?: string
}

export function TypedPhrase({ phrases, className }: TypedPhraseProps) {
  const first = phrases[0] ?? ''
  const [shown, setShown] = React.useState(first)

  React.useEffect(() => {
    if (phrases.length < 2) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    let index = 0
    let timer: ReturnType<typeof setTimeout>

    const tick = () => {
      index = (index + 1) % phrases.length
      setShown(phrases[index] ?? '')
      timer = setTimeout(tick, HOLD_MS)
    }

    timer = setTimeout(tick, HOLD_MS)
    return () => clearTimeout(timer)
  }, [phrases])

  return (
    <>
      {/* The sentence as assistive technology should receive it: once, whole,
          and not re-announced on every swap. */}
      <span className="sr-only">{first}</span>
      <span aria-hidden="true" className={className}>
        {shown}
      </span>
    </>
  )
}
