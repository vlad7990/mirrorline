/**
 * A readable name for a source the scan read (D210).
 *
 * A post often comes back with no title, and the parser falls back to the
 * domain — SPIK's report listed four sources as "tiktok.com tiktok.com post".
 * When the same URL is one of the report's examples, the example already
 * names the format it shows, so the source borrows that.
 */

import type { ReportSource } from '@/lib/niche-scan/report'

const PLATFORM_NAMES: Record<string, string> = {
  'tiktok.com': 'TikTok',
  'instagram.com': 'Instagram',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'facebook.com': 'Facebook',
}

function platformName(domain: string): string {
  const bare = domain.replace(/^www\./, '').toLowerCase()
  return PLATFORM_NAMES[bare] ?? bare
}

export interface SourceLabel {
  readonly title: string
  /** False when the title already says where it is, so the domain is not printed twice. */
  readonly showDomain: boolean
}

export function sourceLabel(
  source: Pick<ReportSource, 'title' | 'domain' | 'url' | 'kind'>,
  formatByUrl: ReadonlyMap<string, string>,
): SourceLabel {
  const untitled = source.title === source.domain || source.title === source.url
  if (!untitled) return { title: source.title, showDomain: true }
  const platform = platformName(source.domain)
  const format = formatByUrl.get(source.url)
  const what = source.kind === 'post' ? 'post' : 'page'
  return { title: format ? `${platform} ${what} · ${format}` : `${platform} ${what}`, showDomain: false }
}
