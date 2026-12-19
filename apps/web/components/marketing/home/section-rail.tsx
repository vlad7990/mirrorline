'use client'

/**
 * A slim jump list for the home page, pinned to the left edge on wide screens.
 *
 * The home page is long on purpose — the owner kept every section (D176) — so
 * the fix for "where am I, and where is pricing" is navigation rather than
 * cutting. It appears once the hero has scrolled away, marks the section in
 * view, and is hidden below 1280px, where the left margin it lives in does
 * not exist; on a phone the page's own order is the navigation. Between 1280
 * and 1536px the margin only fits dots, so the labels appear from 1536px and
 * each dot carries its label as its accessible name and tooltip.
 *
 * Links are ordinary anchors to the section headings, so it works without
 * JavaScript (it simply never appears) and with the keyboard.
 */

import { cn } from '@mirrorline/ui'
import * as React from 'react'

export interface RailItem {
  /** The id of the section's heading. */
  readonly id: string
  readonly label: string
}

export const HOME_RAIL: readonly RailItem[] = [
  { id: 'problems-heading', label: 'The problem' },
  { id: 'changed-heading', label: 'What changed' },
  { id: 'niche-heading', label: 'How it works' },
  { id: 'proof-heading', label: 'The output' },
  { id: 'loop-heading', label: 'The agents' },
  { id: 'metrics-heading', label: 'Metrics' },
  { id: 'audiences-heading', label: 'Who it is for' },
  { id: 'farm-heading', label: 'Not a farm' },
  { id: 'pricing-heading', label: 'Pricing' },
  { id: 'faq-heading', label: 'FAQ' },
]

export function SectionRail({ items = HOME_RAIL }: { readonly items?: readonly RailItem[] }) {
  const [isShown, setIsShown] = React.useState(false)
  const [activeId, setActiveId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const first = document.getElementById(items[0]?.id ?? '')
    const onScroll = () => {
      if (!first) return
      setIsShown(first.getBoundingClientRect().top < window.innerHeight * 0.6)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((node): node is HTMLElement => node !== null)
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length > 0) setActiveId(visible[0]!.target.id)
      },
      { rootMargin: '-30% 0px -60% 0px' },
    )
    headings.forEach((heading) => observer.observe(heading))

    return () => {
      window.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [items])

  return (
    <nav
      aria-label="On this page"
      className={cn(
        'fixed top-1/2 left-3 z-30 hidden -translate-y-1/2 print:hidden xl:block',
        'transition-opacity duration-200 motion-reduce:transition-none',
        isShown ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <ol className="m-0 flex list-none flex-col gap-1 rounded-lg border border-ink-line bg-ink-900/85 p-1.5 backdrop-blur-md">
        {items.map((item) => {
          const isActive = item.id === activeId
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'location' : undefined}
                tabIndex={isShown ? undefined : -1}
                className={cn(
                  'flex items-center gap-2 rounded-md px-1.5 py-1 text-caption whitespace-nowrap no-underline transition-colors 2xl:px-2.5',
                  isActive
                    ? 'font-semibold text-gold-bright 2xl:bg-ink-800'
                    : 'text-on-ink-muted hover:text-on-ink-900',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2 shrink-0 rounded-full',
                    isActive ? 'bg-gold-bright' : 'bg-on-ink-muted/50',
                  )}
                />
                <span aria-hidden="true" className="hidden 2xl:inline">
                  {item.label}
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
