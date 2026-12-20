'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { reviewBadge } from '@/lib/studio/shell'

import { NAV_GROUP_LABEL, type NavGroup, type NavItem, isNavItemActive, navItemsIn } from './nav-items'
import { SlidingIndicator } from './sliding-indicator'

/**
 * The studio navigation list. The sidebar and the mobile drawer both render
 * this, so the active state is worked out in exactly one place.
 *
 * DESIGN.md "Components": "Sidebar nav item: 44px tall; the active one uses
 * accent-soft with dark-coral text."
 */

export function StudioNav({
  className,
  onNavigate,
  reviewCount = null,
}: {
  className?: string
  /** Called after a link is followed, so the mobile drawer can close itself. */
  onNavigate?: () => void
  /** Drafts and posts waiting on a person (D183); null hides the badge. */
  reviewCount?: number | null
}) {
  const pathname = usePathname()
  const badge = reviewBadge(reviewCount)

  const renderItem = (item: NavItem) => {
    const isActive = isNavItemActive(item, pathname)
    const Icon = item.icon
    const itemBadge = item.showsReviewCount ? badge : null
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={isActive ? 'page' : undefined}
          onClick={onNavigate}
          className={[
            // `relative`, so the link paints above the marker behind it. The
            // marker measures this link's offsetTop against the nearest
            // positioned ancestor, which is the wrapper below — so the lists
            // themselves must stay unpositioned.
            'relative flex min-h-touch items-center gap-3 rounded-md px-3 text-label',
            // DESIGN.md "Motion — Press". The screen's own arrival stays
            // instant; only the marker behind the links slides (17 §2).
            'press',
            isActive
              ? 'font-semibold text-on-accent-soft'
              : 'font-medium text-text-muted hover:bg-surface-subtle hover:text-text',
          ].join(' ')}
        >
          <Icon aria-hidden="true" size={18} strokeWidth={1.75} className="shrink-0" />
          <span className="flex-1 truncate">{item.label}</span>
          {itemBadge !== null ? (
            <span className="rounded-full bg-gold-gradient px-2 text-caption leading-5 font-semibold text-ink-900 tabular-nums">
              {itemBadge}
              <span className="sr-only"> waiting for you</span>
            </span>
          ) : null}
        </Link>
      </li>
    )
  }

  const renderGroup = (group: NavGroup) => (
    <div key={group} className="flex flex-col gap-0.5">
      <p
        id={`studio-nav-${group}`}
        className="m-0 px-3 pt-2 pb-1 text-caption font-medium tracking-wide text-text-muted"
      >
        {NAV_GROUP_LABEL[group]}
      </p>
      <ul aria-labelledby={`studio-nav-${group}`} className="m-0 flex list-none flex-col gap-0.5 p-0">
        {navItemsIn(group).map(renderItem)}
      </ul>
    </div>
  )

  return (
    <nav aria-label="Studio" className={className}>
      <div className="relative flex flex-col gap-2">
        {/* The active fill, as one element that moves (17 §2). One marker for
            both groups, so it slides from Calendar to Settings as one motion. */}
        <SlidingIndicator axis="y" activeKey={pathname} className="nav-indicator" />
        {renderGroup('work')}
        {renderGroup('setup')}
      </div>
    </nav>
  )
}
