/**
 * What the client gives the Brand Builder (D219): links, files, and
 * references. Pure, so it is tested without a database.
 *
 * Two fences live here rather than in the prompt, because a prompt can be
 * talked out of a rule and a function cannot:
 * - **Social profiles are never fetched** (non-negotiable 3). A link to
 *   Instagram, TikTok, YouTube, Facebook, X or LinkedIn is recorded as the
 *   client's handle, and only the client's own website domains are opened.
 * - **A reference is someone else's.** It is read for style only; the prompt
 *   is told so, and the draft parser drops any word list taken from one.
 */

export type SourceKind = 'link' | 'file' | 'reference-link' | 'reference-file'

export interface BrandSource {
  readonly id: string
  readonly kind: SourceKind
  readonly label: string
  readonly url?: string
  readonly path?: string
  readonly mime?: string
  readonly addedAt: string
}

const SOCIAL = /(^|\.)(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|facebook\.com|fb\.com|x\.com|twitter\.com|linkedin\.com|threads\.net|pinterest\.com)$/i

export const MAX_SOURCES = 12

export function normaliseUrl(raw: string): URL | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 500) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.')) return null
    // Never a private or local address: the agent's search runs from our servers.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname)) return null
    return url
  } catch {
    return null
  }
}

export function isSocial(url: URL): boolean {
  return SOCIAL.test(url.hostname.replace(/^www\./, ''))
}

export function parseSources(value: unknown): readonly BrandSource[] {
  if (!Array.isArray(value)) return []
  const out: BrandSource[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const kind = record.kind
    if (kind !== 'link' && kind !== 'file' && kind !== 'reference-link' && kind !== 'reference-file') continue
    if (typeof record.id !== 'string' || typeof record.label !== 'string') continue
    out.push({
      id: record.id,
      kind,
      label: record.label.slice(0, 160),
      url: typeof record.url === 'string' ? record.url : undefined,
      path: typeof record.path === 'string' ? record.path : undefined,
      mime: typeof record.mime === 'string' ? record.mime : undefined,
      addedAt: typeof record.addedAt === 'string' ? record.addedAt : new Date(0).toISOString(),
    })
  }
  return out.slice(0, MAX_SOURCES)
}

/** Website domains the agent may search inside: links only, never social. */
export function searchableDomains(sources: readonly BrandSource[]): readonly string[] {
  const domains = new Set<string>()
  for (const source of sources) {
    if ((source.kind !== 'link' && source.kind !== 'reference-link') || !source.url) continue
    const url = normaliseUrl(source.url)
    if (url && !isSocial(url)) domains.add(url.hostname.replace(/^www\./, ''))
  }
  return [...domains].slice(0, 5)
}

export const ACCEPTED_FILE_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024

export function checkFile(file: { readonly type: string; readonly size: number; readonly name: string }):
  | { readonly ok: true; readonly extension: string; readonly mime: string }
  | { readonly ok: false; readonly message: string } {
  let mime = file.type
  // Browsers often send markdown and some decks with no type; trust the name only for those.
  if (!mime || mime === 'application/octet-stream') {
    const lower = file.name.toLowerCase()
    if (lower.endsWith('.md')) mime = 'text/markdown'
    else if (lower.endsWith('.pptx')) mime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    else if (lower.endsWith('.docx')) mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  const extension = ACCEPTED_FILE_TYPES[mime]
  if (!extension) return { ok: false, message: 'Use a PDF, PowerPoint, Word, text file or an image (PNG, JPG, WebP).' }
  if (file.size === 0) return { ok: false, message: 'That file is empty.' }
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: 'Files can be up to 10 MB.' }
  return { ok: true, extension, mime }
}
