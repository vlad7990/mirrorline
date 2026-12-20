/**
 * The studio navigation, in the order DESIGN.md "Layout" fixes:
 * "navigation: Home, Upload, Trends, Calendar, Results, Agents, Brand kit,
 * Settings".
 *
 * One list, shared by the desktop sidebar and the mobile drawer, so the two can
 * never drift apart.
 *
 * **One rename in v4, from 16 §5.** Trends is "Niche Scan", which is what the
 * screen has actually been since PR6 — the agents research your niche rather
 * than handing you a trending list.
 *
 * **Eight items, and it stays eight.** 16 §5 added three screens and this list
 * briefly ran to eleven, which is where this note comes from. A sidebar is not
 * an index of the routes that exist; it is the handful of places someone goes
 * often, and every item added makes the other ten slightly harder to find. The
 * three measurement screens are reached from wherever someone already is when
 * they want them:
 *
 * - **Goals and KPIs** — a Results tab, and a link on Home's goal card, which
 *   is the thing you are reading when you decide to change a target.
 * - **Accounts** — a Results tab, and a link from Connected accounts in
 *   Settings, which is where you are when an account is the thing on your mind.
 * - **Portfolio** — the workspace switcher. It is the only cross-workspace
 *   screen in the product, and the switcher is already the control for "which
 *   brand am I looking at".
 *
 * All three keep their own route, their own `<h1>`, and their own e2e and axe
 * coverage. Only the sidebar shortcut is gone.
 */

import {
  CalendarDays,
  ChartLine,
  House,
  ListChecks,
  type LucideIcon,
  Palette,
  Radar,
  Bot,
  Settings,
} from 'lucide-react'

/**
 * Two groups (D183): the work someone does every day, and the setup they touch
 * once and come back to rarely. A label between them is the cheapest way to
 * make eight items scan as two short lists.
 */
export type NavGroup = 'work' | 'setup'

export const NAV_GROUP_LABEL: Record<NavGroup, string> = {
  work: 'Work',
  setup: 'Setup',
}

export interface NavItem {
  readonly href: string
  readonly label: string
  readonly group: NavGroup
  /** Decoration: the label is the accessible name, so the icon is hidden. */
  readonly icon: LucideIcon
  /**
   * Shows the shell's waiting count beside the label. Only Review sets it —
   * one badge in the frame reads as "this needs you"; several read as noise.
   */
  readonly showsReviewCount?: boolean
  /**
   * Other routes this item should light up for.
   *
   * Without it, opening Goals and KPIs or Accounts leaves the whole sidebar
   * unhighlighted — the reader is somewhere the nav says they are not. Both
   * are Results tabs as well as routes, so Results is the honest answer to
   * "where am I".
   */
  readonly alsoActiveFor?: readonly string[]
}

/**
 * **D183: Upload became the sidebar's button and Review took its slot.**
 * Upload is an action rather than a place, and Home already led with it as
 * "New upload"; as a nav item it was the eighth entry doing a button's job.
 * Review is the queue the compliance gate fills — every video waits there for
 * a person before it can be scheduled — and it had no place in the frame at
 * all. Still eight.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/app/home', label: 'Home', group: 'work', icon: House },
  {
    href: '/app/review',
    label: 'Review',
    group: 'work',
    icon: ListChecks,
    showsReviewCount: true,
  },
  { href: '/app/trends', label: 'Niche Scan', group: 'work', icon: Radar },
  { href: '/app/calendar', label: 'Calendar', group: 'work', icon: CalendarDays },
  {
    href: '/app/results',
    label: 'Results',
    group: 'work',
    icon: ChartLine,
    alsoActiveFor: ['/app/goals', '/app/accounts'],
  },
  { href: '/app/agents', label: 'Agents', group: 'work', icon: Bot },
  { href: '/app/brand-kit', label: 'Brand kit', group: 'setup', icon: Palette },
  { href: '/app/settings', label: 'Settings', group: 'setup', icon: Settings },
]

/** The items of one group, in sidebar order. */
export function navItemsIn(group: NavGroup): readonly NavItem[] {
  return NAV_ITEMS.filter((item) => item.group === group)
}

/**
 * True when `pathname` is this item's route, a page nested under it, or one of
 * the routes it stands in for, so no screen leaves every item unhighlighted.
 *
 * `/app/portfolio` is deliberately claimed by no item: it is reached from the
 * workspace switcher, which sits above the nav, so lighting up a nav item
 * there would point at the wrong control.
 */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  const routes = [item.href, ...(item.alsoActiveFor ?? [])]
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`))
}
