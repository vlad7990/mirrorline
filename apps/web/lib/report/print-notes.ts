/**
 * The sentence a printed report carries on its own face, from one place.
 *
 * `AI_NOTE` was a private constant inside `niche-report-panel.tsx`, which was
 * right while that panel was the only thing anybody printed. The $79 report
 * prints now too and needs the same sentence on its cover, so the choice was to
 * copy it or to share it.
 *
 * Shared, for the reason the guarantee wording is: non-negotiable 4 requires AI
 * work to be labelled, and a second copy of a disclosure is a second copy that
 * can be edited alone. Two documents disclosing the same thing in two slightly
 * different sentences is how one of them stops being the disclosure we agreed.
 */

/**
 * Who made the report, and what we did and did not keep.
 *
 * Three claims, each load-bearing: an AI wrote it (non-negotiable 4), the
 * sources are public posts and published guides (master §6.3's evidence
 * classes), and we hold **the link and the description, never the video or the
 * audio** (non-negotiable 1, D115).
 */
export const AI_NOTE =
  'Researched and written by Mirrorline’s Trend Scout agent (an AI), from public posts and published guides. Every example is a link to its source: we keep the link and the description of the format, never the video or the audio.'
