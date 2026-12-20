import { Button, Card } from '@mirrorline/ui'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { Camera, Clapperboard, Upload } from 'lucide-react'

import type { ReadyToFilm } from '@/lib/review/review-kinds'

/**
 * Approved, not filmed yet (D191). "Approve to film" used to end in nothing
 * visible; this is where the idea goes next, with what to shoot, and the way
 * on to Upload with that idea already picked.
 *
 * `canUpload` is `VIDEO_ENABLED`. With it off the upload panel does not
 * exist, so the card says what to do instead of linking to a screen that
 * would not have the idea on it.
 */
export function ReadyToFilmCard({
  items,
  canUpload,
  compact = false,
}: {
  readonly items: readonly ReadyToFilm[]
  readonly canUpload: boolean
  /** Home shows titles only. */
  readonly compact?: boolean
}) {
  if (items.length === 0) return null

  return (
    <Card as="section" aria-labelledby="ready-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2
          id="ready-heading"
          className="m-0 inline-flex items-center gap-2 font-heading text-title text-text"
        >
          <Clapperboard aria-hidden="true" size={20} className="text-primary dark:text-accent" />
          Ready to film
        </h2>
        <p className="m-0 text-caption text-text-muted">
          {canUpload
            ? 'Ideas you approved. Film one, then upload the footage and we cut it.'
            : 'Ideas you approved. Film one and keep the file — uploading footage for cutting opens soon.'}
        </p>
      </div>

      <ol className="m-0 flex list-none flex-col p-0">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="log-in stagger flex flex-col gap-2 border-t border-border py-3"
            style={{ '--index': Math.min(index, 6) } as CSSProperties}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-label font-medium text-text">{item.title}</span>
                {!compact && item.hook ? (
                  <span className="font-heading text-label text-text-muted italic">“{item.hook}”</span>
                ) : null}
              </div>
              {canUpload ? (
                <Button asChild variant="secondary">
                  <Link href={`/app/upload?idea=${encodeURIComponent(item.id)}`}>
                    <Upload aria-hidden="true" size={16} />
                    Upload footage
                  </Link>
                </Button>
              ) : null}
            </div>
            {!compact && item.footage.length > 0 ? (
              <details className="group">
                <summary className="inline-flex cursor-pointer items-center gap-1.5 text-caption font-medium text-primary dark:text-accent">
                  <Camera aria-hidden="true" size={13} />
                  Shot list ({item.footage.length})
                </summary>
                <ul className="m-0 mt-2 flex flex-col gap-1 pl-5 text-label font-normal text-text">
                  {item.footage.map((shot) => (
                    <li key={shot}>{shot}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  )
}
