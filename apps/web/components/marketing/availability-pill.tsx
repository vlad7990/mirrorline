import { cn } from '@mirrorline/ui'

import { AVAILABILITY_LABEL, type AgentAvailability } from './agents'

/**
 * Says what an agent does for a client today. Live steps use the same soft
 * success pill as "The gate"; the rest are neutral outlines, so nothing
 * unbuilt borrows the look of something that works.
 */
export function AvailabilityPill({ availability }: { readonly availability: AgentAvailability }) {
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-caption font-semibold',
        availability === 'live'
          ? 'bg-success-soft text-on-success-soft'
          : 'border border-border text-text-muted',
      )}
    >
      {AVAILABILITY_LABEL[availability]}
    </span>
  )
}
