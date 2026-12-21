'use client'

import { ViewerPanel, cn } from '@mirrorline/ui'
import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CAPTION_LABEL, CAPTION_STYLES, readableOn, type BrandColor, type CaptionStyle } from '@/lib/brand-kit/kit'

/**
 * A 9:16 phone showing the kit as a video would wear it (D219): the logo, the
 * name, and a caption arriving word by word in the chosen style. Colours come
 * from the kit; with none, a neutral ink. The caption line is the client's
 * tagline or their latest idea's title — never a sample from another account.
 */
export function PhonePreview({
  colors,
  captionStyle,
  logoUrl,
  name,
  line,
  onStyle,
}: {
  readonly colors: readonly BrandColor[]
  readonly captionStyle: CaptionStyle | null
  readonly logoUrl: string | null
  readonly name: string
  readonly line: string
  /** When given, choosing a style calls it (the kit saves); otherwise preview only. */
  readonly onStyle?: (style: CaptionStyle) => void
}) {
  const [style, setStyle] = useState<CaptionStyle>(captionStyle ?? 'bold-highlight')
  const [run, setRun] = useState(0)
  const [shown, setShown] = useState(0)
  const words = line.split(/\s+/).filter(Boolean).slice(0, 14)

  useEffect(() => setStyle(captionStyle ?? 'bold-highlight'), [captionStyle])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setShown(words.length)
      return
    }
    setShown(0)
    let index = 0
    const timer = window.setInterval(() => {
      index += 1
      setShown(index)
      if (index >= words.length) window.clearInterval(timer)
    }, 260)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, run, line])

  const primary = colors.find((color) => color.role === 'primary')?.hex ?? colors[0]?.hex ?? '#14171C'
  const accent = colors.find((color) => color.role === 'accent')?.hex ?? colors[1]?.hex ?? '#C8A24A'
  const background = colors.find((color) => color.role === 'background')?.hex ?? '#F3E9DC'
  const last = Math.max(0, words.length - 2)

  const frame =
    style === 'editorial-serif' ? { backgroundColor: background, color: readableOn(background, primary) }
      : { backgroundColor: primary, color: readableOn(primary, '#FFFFFF') }

  return (
    <section aria-labelledby="preview-heading" className="flex flex-col gap-3" data-testid="phone-preview">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 font-heading text-subtitle text-text" id="preview-heading">
          How your videos will look
        </h2>
        <button
          className="inline-flex items-center gap-1 text-caption font-medium text-primary dark:text-accent"
          onClick={() => setRun((value) => value + 1)}
          type="button"
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          Play again
        </button>
      </div>

      <ViewerPanel className="items-center">
        <div
          aria-label={`Preview of a ${CAPTION_LABEL[style]} caption: ${line}`}
          className="relative flex aspect-[9/16] w-full max-w-[15rem] flex-col justify-between overflow-hidden rounded-[1.6rem] border-4 border-black/80 p-4 shadow-xl transition-colors duration-500"
          role="img"
          style={frame}
        >
          <div className="flex items-center gap-2">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" className="size-7 rounded-md bg-white/90 object-contain p-0.5" src={logoUrl} />
            ) : null}
            <span className="truncate text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: frame.color }}>
              {name}
            </span>
          </div>

          {/* `relative z-[1]` keeps the words above their frame in axe's reading of the page:
              in the sticky column, a clipped word was measured against the page behind it. */}
          <p
            className={cn(
              'relative z-[1] m-0 text-[19px] leading-snug',
              style === 'bold-highlight' && 'font-heading font-bold',
              style === 'clean-minimal' && 'font-body font-semibold',
            )}
            style={{
              // Explicit, not inherited: base styles colour body text for the page theme,
              // and this caption sits on the brand's own colour, not the page.
              color: frame.color,
              ...(style === 'editorial-serif' ? { fontFamily: 'Georgia, "Times New Roman", serif' } : {}),
            }}
          >
            {words.map((word, index) => {
              const visible = index < shown
              const key = style === 'bold-highlight' && index >= last
              return (
                <span
                  className={cn('caption-word me-[0.28em] inline-block', visible ? 'is-in' : 'invisible')}
                  key={`${run}-${index}`}
                >
                  {key ? (
                    <mark className="rounded-sm px-1" style={{ backgroundColor: accent, color: readableOn(accent, '#14171C') }}>
                      {word}
                    </mark>
                  ) : (
                    word
                  )}
                </span>
              )
            })}
          </p>

          <span className="self-start rounded-full bg-black px-2 py-0.5 text-[11px] font-medium text-white">Preview · not a real post</span>
        </div>
      </ViewerPanel>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-1.5 text-caption text-text-muted">
          Caption style{onStyle ? '' : ' — try them; saving opens with the Brand Builder'}
        </legend>
        <div className="flex flex-wrap gap-2">
          {CAPTION_STYLES.map((option) => (
            <label className="press" key={option}>
              <input
                checked={style === option}
                className="peer sr-only"
                name="caption-style"
                onChange={() => {
                  setStyle(option)
                  onStyle?.(option)
                }}
                type="radio"
                value={option}
              />
              <span className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border px-3 text-caption font-medium text-text peer-checked:border-primary peer-checked:bg-surface-subtle peer-focus-visible:outline-2 peer-focus-visible:outline-primary dark:peer-checked:border-accent">
                {CAPTION_LABEL[option]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  )
}
