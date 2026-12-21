/**
 * Text that was cut by a length cap, cut where a reader expects (D210).
 *
 * The report parser caps every field with a plain `slice`, so a cap can land
 * mid-word: SPIK's first report printed a brand-risk note ending "since SPI".
 * Stored findings keep whatever was cut; these helpers make the cut readable
 * at display time without pretending the missing words are there.
 */

/** Cut to at most `max` characters, at a word boundary, with an ellipsis. */
export function clipText(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  const head = space > max * 0.6 ? cut.slice(0, space) : cut
  return `${head.replace(/[\s,;:—–-]+$/, '')}…`
}

/**
 * A stored field that hit its cap was cut mid-thought. When the text is at
 * least `cap` long and does not end a sentence, drop the broken last word and
 * mark the cut; otherwise return it unchanged.
 */
export function repairCut(text: string, cap: number): string {
  const trimmed = text.trim()
  if (trimmed.length < cap || /[.!?…)"”]$/.test(trimmed)) return trimmed
  const space = trimmed.lastIndexOf(' ')
  const head = space > 0 ? trimmed.slice(0, space) : trimmed
  return `${head.replace(/[\s,;:—–-]+$/, '')}…`
}
