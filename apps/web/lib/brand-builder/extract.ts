import { strFromU8, unzipSync } from 'fflate'

/**
 * Text out of a Word document or a PowerPoint deck (D219), so the agent can
 * read them; PDFs and images go to the model as they are. Office files are
 * zips of XML: the words are in `<w:t>` (Word) and `<a:t>` (slides).
 */
export function officeText(bytes: Uint8Array, kind: 'docx' | 'pptx', maxChars = 12000): string {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, {
      filter: (file) =>
        kind === 'docx' ? file.name === 'word/document.xml' : /^ppt\/slides\/slide\d+\.xml$/.test(file.name),
    })
  } catch {
    return ''
  }
  const names = Object.keys(files).sort((a, b) => {
    const number = (name: string) => Number(name.match(/(\d+)\.xml$/)?.[1] ?? 0)
    return number(a) - number(b)
  })
  const tag = kind === 'docx' ? 'w:t' : 'a:t'
  const parts: string[] = []
  for (const name of names) {
    const xml = strFromU8(files[name] as Uint8Array)
    const paragraphs = xml.split(kind === 'docx' ? '</w:p>' : '</a:p>')
    const text = paragraphs
      .map((paragraph) =>
        [...paragraph.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`, 'g'))].map((match) => match[1]).join(''),
      )
      .filter((line) => line.trim().length > 0)
      .join('\n')
    if (text) parts.push(kind === 'pptx' ? `[Slide ${names.indexOf(name) + 1}]\n${text}` : text)
  }
  return decode(parts.join('\n\n')).slice(0, maxChars)
}

function decode(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}
