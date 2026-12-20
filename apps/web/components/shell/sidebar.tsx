'use client'

import Link from 'next/link'
import { LogoWordmark } from '@mirrorline/ui'

import type { ShellFacts } from '@/lib/studio/shell'

import { SidebarFooter, UploadButton } from './sidebar-sections'
import { StudioNav } from './studio-nav'
import { WorkspaceSwitcher } from './workspace-switcher'

/**
 * The studio sidebar: 240px, fixed, desktop only.
 *
 * DESIGN.md "Layout": "a fixed 240px left sidebar ... Sidebar contents, in
 * order: logo, workspace switcher, navigation, usage meter at the bottom."
 *
 * D183 keeps that order and fills it in: the Upload button under the
 * switcher, the nav in two groups with icons and a Review count, and a footer
 * of connection status, help and the account menu (which holds the theme
 * switch and sign out).
 *
 * ## Ink, like the site's own chrome (D122)
 *
 * `band-ink` remaps the semantic tokens — background, surface, border, text —
 * to the ink set, which is how the public site paints a dark section without
 * any component knowing it exists. Reusing it is the whole point of the
 * restyle: a client walks from a gold-and-ink marketing page into a studio
 * whose frame is the same material, and `Card`, `Button` and the nav need no
 * studio-specific variants to come along.
 *
 * `chrome-ink` is the one pair `band-ink` does not cover — the nav's selected
 * state, which is `accent-soft` and would otherwise stay a cream pill from the
 * light theme.
 *
 * The content area is untouched and stays light by default. An instrument is
 * read for hours: the frame can be dark, the work cannot.
 */

const LOGO_SIZE = 26

export function Sidebar({ className, facts }: { className?: string; readonly facts: ShellFacts }) {
  return (
    // A landmark, not a bare <div>: the wordmark, the workspace switcher and
    // the account menu all sit outside <main>, and content that belongs to no
    // landmark is content a screen-reader user cannot jump to. The
    // <nav aria-label="Studio"> stays nested inside it.
    <aside
      aria-label="Workspace"
      className={[
        'band-ink chrome-ink flex h-full w-sidebar flex-col gap-3.5 overflow-y-auto border-r border-border bg-background px-4 py-6',
        className ?? '',
      ].join(' ')}
    >
      <Link href="/app/home" className="inline-flex rounded-md px-2 pb-1">
        {/* The site's treatment, exactly: gold loop, light word (D25). */}
        <LogoWordmark size={LOGO_SIZE} markClassName="text-gold-bright" />
      </Link>

      <WorkspaceSwitcher
        name={facts.workspaceName}
        subtitle={facts.workspaceSubtitle}
        logoUrl={facts.workspaceLogoUrl}
        canEditLogo={facts.canEditLogo}
      />

      <UploadButton />

      <StudioNav reviewCount={facts.reviewCount} />

      {/* Pushes the footer to the bottom of a full-height sidebar. */}
      <div className="flex-1" />

      {/* D183: connection status, help and the account menu, which now holds
          the theme switch. No usage meter (D181) until the Publisher posts. */}
      <SidebarFooter facts={facts} />
    </aside>
  )
}
