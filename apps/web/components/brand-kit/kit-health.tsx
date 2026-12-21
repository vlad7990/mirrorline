import { Card } from '@mirrorline/ui'
import { Check, Circle } from 'lucide-react'
import type { CSSProperties } from 'react'

import type { PieceStatus } from '@/lib/brand-kit/kit'

/**
 * How complete the kit is (D219): a ring that fills to the real share, and
 * each piece with the agent that reads it — so "why fill this in" is answered
 * next to the gap.
 */
export function KitHealth({ pieces, percent }: { readonly pieces: readonly PieceStatus[]; readonly percent: number }) {
  const radius = 42
  const circumference = 2 * Math.PI * radius
  return (
    <Card as="section" aria-labelledby="kit-health-heading" className="flex flex-col gap-5 p-5 md:flex-row md:items-center" data-testid="kit-health">
      <div className="relative grid size-32 shrink-0 place-items-center self-center">
        <svg aria-hidden="true" className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
          <circle className="text-neutral-soft" cx="50" cy="50" fill="none" r={radius} stroke="currentColor" strokeWidth="9" />
          <circle
            className="kit-ring text-primary dark:text-accent"
            cx="50"
            cy="50"
            fill="none"
            r={radius}
            stroke="currentColor"
            strokeDasharray={circumference}
            strokeLinecap="round"
            strokeWidth="9"
            style={{ '--ring-from': circumference, '--ring-to': circumference * (1 - percent / 100) } as CSSProperties}
          />
        </svg>
        <span className="flex flex-col items-center">
          <span className="font-heading text-title text-text">{percent}%</span>
          <span className="text-caption text-text-muted">complete</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="m-0 text-label font-semibold text-text" id="kit-health-heading">
          Your kit, and which agent reads each part
        </h2>
        <ul className="m-0 grid list-none gap-x-6 gap-y-1.5 p-0 sm:grid-cols-2">
          {pieces.map((piece, index) => (
            <li className="log-in stagger flex items-start gap-2 text-meta" key={piece.piece} style={{ '--index': index } as CSSProperties}>
              {piece.done ? (
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-muted" />
              )}
              <span className="flex flex-col">
                <span className={piece.done ? 'text-text' : 'text-text-muted'}>
                  {piece.label}
                  <span className="sr-only">{piece.done ? ' — done' : ' — not set yet'}</span>
                </span>
                <span className="text-caption text-text-muted">Read by {piece.usedBy}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
