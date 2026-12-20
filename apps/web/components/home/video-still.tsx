import Image from 'next/image'
import { Clapperboard, Play, Scissors, Sparkles } from 'lucide-react'

import { ORIGIN_TAG, type VideoFormat, type VideoOrigin } from './home-today'

/**
 * A video's still, in its own shape (D184, D186): tall 9:16 for a short, wide
 * 16:9 for a long upload. Decoration — the title beside it carries the
 * meaning — so it is hidden from assistive tech.
 *
 * **The origin is branded on the frame** (D186). A short cut from the
 * client's own long video wears a gold "Clip" band with scissors; a remake of
 * a trending format wears "Remake"; the long upload wears "Full episode". The
 * same mark appears wherever the video does, so the line from one long video
 * to its many shorts reads at a glance.
 */

const SIZE: Record<'sm' | 'md', Record<VideoFormat, string>> = {
  sm: { short: 'h-14 w-8', long: 'h-14 w-[100px]' },
  md: { short: 'h-28 w-16', long: 'h-28 w-[200px]' },
}

const ORIGIN_ICON: Record<VideoOrigin, typeof Scissors> = {
  clip: Scissors,
  remake: Sparkles,
  episode: Clapperboard,
}

export function VideoStill({
  posterSrc,
  format,
  origin,
  durationLabel = null,
  hasAiScenes = false,
  size = 'sm',
}: {
  readonly posterSrc: string | null
  readonly format: VideoFormat
  readonly origin: VideoOrigin
  readonly durationLabel?: string | null
  readonly hasAiScenes?: boolean
  readonly size?: 'sm' | 'md'
}) {
  const isLong = format === 'long'
  const Icon = ORIGIN_ICON[origin]
  // A signed storage URL expires, so the optimiser must not cache it.
  const isRemote = posterSrc !== null && /^https?:/.test(posterSrc)
  const showBand = size === 'md' || isLong

  return (
    <span
      aria-hidden="true"
      className={[
        'relative block shrink-0 overflow-hidden rounded-md bg-ink-900 ring-1 ring-border',
        SIZE[size][format],
      ].join(' ')}
    >
      {posterSrc ? (
        <Image
          src={posterSrc}
          alt=""
          fill
          unoptimized={isRemote}
          sizes={size === 'md' ? (isLong ? '200px' : '64px') : isLong ? '100px' : '32px'}
          className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-110"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-on-ink-muted">
          <Icon size={14} />
        </span>
      )}

      <span className="absolute inset-0 flex items-center justify-center bg-ink-900/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <Play size={isLong || size === 'md' ? 16 : 12} className="fill-current text-on-ink-900" />
      </span>

      {/* The origin mark. On a 32px-wide short there is room for the icon
          only, as a corner tab; anywhere bigger it is a band with the word. */}
      {showBand ? (
        <span
          className={[
            'absolute top-0 left-0 inline-flex items-center gap-1 rounded-br-md px-1.5 py-0.5 text-[0.6rem] leading-3 font-bold tracking-wide uppercase',
            origin === 'clip' ? 'bg-gold-gradient text-ink-900' : 'bg-ink-900/85 text-gold-bright',
          ].join(' ')}
        >
          <Icon size={10} strokeWidth={2.5} />
          {ORIGIN_TAG[origin]}
        </span>
      ) : (
        <span
          className={[
            'absolute top-0 left-0 inline-flex size-3.5 items-center justify-center rounded-br-sm',
            origin === 'clip' ? 'bg-gold-gradient text-ink-900' : 'bg-ink-900/85 text-gold-bright',
          ].join(' ')}
        >
          <Icon size={8} strokeWidth={3} />
        </span>
      )}

      {hasAiScenes ? (
        <span className="absolute right-0.5 bottom-0.5 rounded-sm bg-ink-900/85 px-1 text-[0.55rem] leading-3 font-bold text-gold-bright">
          AI
        </span>
      ) : isLong && durationLabel ? (
        <span className="machine absolute right-1 bottom-1 rounded-sm bg-ink-900/85 px-1 text-[0.6rem] leading-3.5 text-on-ink-900">
          {durationLabel}
        </span>
      ) : null}
    </span>
  )
}
