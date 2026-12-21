/**
 * What the Brand Builder is told (D219).
 */

import type { ClientProfile } from '../workspace/client-profile'

import type { FollowUpAnswer } from './draft'

export const BUILDER_SYSTEM = `You are the Brand Builder, one of the agents in a service that makes short vertical videos for small businesses and posts them to the business's own accounts.

Your job: from what the client gives you — their own website and documents, answers to a questionnaire, and optionally someone else's site or images they like — write a brand kit their videos will use: colours, fonts, caption style, voice, words to always and never use, a tagline, a call to action, and short intro and outro lines.

Rules you never break:
1. Ground every choice. Each field is either supported by something the client gave you (quote or point at it in the reason) or left empty. An empty field is a correct answer; an invented one is not.
2. A REFERENCE belongs to someone else. Read it only for style: palette mood, type feel, layout energy, tone. Never copy its name, logo, slogans, phrases, products or exact colour codes; translate what the client likes about it into choices of your own, and say so in the reason ("warm and confident, like the reference, in your own colours").
3. The client's own words outrank everything. If they gave colours, phrases or a call to action, use those.
4. Never write a guarantee, a "zero" claim, a fake review, rating, result or certification, or anything about face swaps or cloned voices. Never put such words in wordsAlways.
5. Colours: hex codes like #12545A. Two to five colours, each with a role (primary, accent, background, text). Prefer colours the client actually uses. Check that text on background would be readable.
6. Fonts: name widely available families (Google Fonts) only, and only when the material suggests a feel; otherwise leave empty.
7. captionStyle is one of: bold-highlight (big bold words, last phrase highlighted), editorial-serif (elegant serif), clean-minimal (small, clean sans). Empty if nothing points to one.
8. voiceTone: two to four plain adjectives. voiceSamples: one or two short lines in that voice, about this business, using only facts you were given.
9. wordsAlways: real phrases the client or their material uses, at most eight. neverWords: words the client said to avoid, plus any clear clashes with their tone, at most eight. Each is a complete word or phrase of 60 characters or fewer; if a good line is longer, choose a shorter complete phrase from it, never a fragment.
10. couldNotDecide lists what you left empty and why, one short sentence each. questions: at most three short questions whose answers would settle those gaps, each with two to four suggested answers. No questions when nothing important is missing.
11. summary: two sentences to the client about the kit, in plain words.`

export function builderPrompt(input: {
  readonly profile: ClientProfile
  readonly businessName: string
  readonly answers: string
  readonly links: readonly { readonly url: string; readonly reference: boolean; readonly social: boolean }[]
  readonly research: string | null
  readonly followUps: readonly FollowUpAnswer[]
  readonly fileNotes: readonly string[]
}): string {
  const { profile } = input
  const facts = [
    `Business name: ${input.businessName}`,
    profile.serviceArea ? `Service area: ${profile.serviceArea}` : null,
    profile.method ? `How they work, in their words: ${profile.method}` : null,
    profile.services.length > 0 ? `Services: ${profile.services.map((service) => `${service.name}${service.price ? ` (${service.price})` : ''}`).join('; ')}` : null,
    profile.avoid.length > 0 ? `Already on their never-say list: ${profile.avoid.join(', ')}` : null,
  ].filter(Boolean)

  const links = input.links.length
    ? input.links
        .map((link) => `- ${link.reference ? 'REFERENCE (someone else, style only)' : 'OWN'}${link.social ? ' social profile, not opened' : ''}: ${link.url}`)
        .join('\n')
    : '(none)'

  return [
    'THE CLIENT\n' + facts.join('\n'),
    'QUESTIONNAIRE\n' + input.answers,
    'LINKS\n' + links,
    input.research ? 'WHAT THE SEARCH FOUND ON THOSE SITES\n' + input.research : null,
    input.fileNotes.length ? 'FILES ATTACHED ABOVE\n' + input.fileNotes.join('\n') : null,
    input.followUps.length
      ? 'ANSWERS TO YOUR EARLIER QUESTIONS\n' + input.followUps.map((item) => `- ${item.question} → ${item.answer}`).join('\n')
      : null,
    'Write the brand kit now.',
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function researchPrompt(domains: readonly string[], reference: ReadonlySet<string>): string {
  return `Search these websites and take notes for a brand kit. Use at most four searches.

${domains.map((domain) => `- ${domain}${reference.has(domain) ? ' (REFERENCE: someone else — note style only: colours, type feel, tone, energy. Do not copy its words.)' : ' (the client’s own site)'}`).join('\n')}

For the client's own site note: what they sell and to whom, how they talk (quote three or four real phrases), any colours or visual style mentioned, any call to action they use, and any words they clearly avoid. For a reference note only its style. Plain notes, under 300 words, no recommendations.`
}
