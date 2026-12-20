/** Small rules for the example cards in the Niche Scan panel (D181). */

/** False for the scan's placeholders for "no hook could be read". */
export function isStatedHook(hookType: string | null | undefined): boolean {
  const value = hookType?.trim().toLowerCase() ?? ''
  return value !== '' && value !== 'unstated' && value !== 'unknown' && value !== 'none'
}

/**
 * The source note without the search query or the trailing caveats:
 * "Found via TikTok search 'ecu repair tiktok board level'; no view/length
 * numbers shown on the page." → "Found via TikTok search". The full note is
 * kept as the element's title and in the database.
 */
export function shortSourceNote(note: string): string {
  const first = note.split(';')[0] ?? note
  const short = first.replace(/\s*['‘“"][^'’”"]*['’”"]/g, '').replace(/\s+/g, ' ').trim()
  return short === '' ? note : short.replace(/[.,:]$/, '')
}
