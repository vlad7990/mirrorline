'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { LogoWordmark } from '@mirrorline/ui'

import { CloseIcon, MenuIcon } from '@/components/icons'
import type { ShellFacts } from '@/lib/studio/shell'

import { SidebarFooter, UploadButton } from './sidebar-sections'
import { StudioNav } from './studio-nav'
import { WorkspaceSwitcher } from './workspace-switcher'

/**
 * The shell below 1024px: a top bar, and the sidebar as a drawer.
 *
 * The drawer is a native <dialog> opened with showModal(), which traps focus,
 * makes the page behind it inert and closes on Escape without any extra code.
 * @mirrorline/ui wraps Radix for in-page dialogs, but its Dialog is not
 * exported yet and @radix-ui/react-dialog does not resolve from this app.
 *
 * DESIGN.md "Layout": "Mobile at 390 × 844: single column, 18px side padding,
 * large touch targets."
 */

const LOGO_SIZE = 24
const ICON_SIZE = 22

export function MobileNav({ facts }: { readonly facts: ShellFacts }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  const close = useCallback(() => setIsOpen(false), [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  // D187: Milo floats at z-60 and sat over the drawer's footer on a phone,
  // covering the account menu. The drawer says it is open on <html>, and
  // `globals.css` steps him aside until it closes.
  useEffect(() => {
    const root = document.documentElement
    if (isOpen) root.dataset.studioDrawerOpen = 'true'
    else delete root.dataset.studioDrawerOpen
    return () => {
      delete root.dataset.studioDrawerOpen
    }
  }, [isOpen])

  return (
    // Ink, for the same reason the sidebar is (D122): below 1024px this bar
    // *is* the studio's chrome, and a light bar over a restyled app would be
    // the one surface that did not follow.
    <header className="band-ink chrome-ink sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background px-[18px] py-2.5 lg:hidden">
      <Link href="/app/home" className="inline-flex rounded-md">
        <LogoWordmark size={LOGO_SIZE} markClassName="text-gold-bright" />
      </Link>

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-expanded={isOpen}
        className="press inline-flex h-touch w-touch items-center justify-center rounded-md border border-border text-text"
      >
        <MenuIcon size={ICON_SIZE} />
        <span className="sr-only">Open menu</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Studio menu"
        onClose={close}
        onClick={(event) => {
          // A click that lands on the dialog itself is a click on the backdrop:
          // every child covers the drawer's own box.
          if (event.target === dialogRef.current) close()
        }}
        // Deliberately not animated. DESIGN.md gives drawers `--ease-drawer`,
        // and @mirrorline/ui's `Drawer` is where that lives — the calendar's
        // review sheet uses it. This one is a native <dialog> put into the top
        // layer by showModal(), which cannot be transitioned without a
        // keyframe in theme.css, and theme.css is not this app's to edit. It
        // opens instantly, which is also the right call for a menu a person
        // taps many times a day.
        className="band-ink chrome-ink fixed top-0 bottom-0 left-0 m-0 h-full max-h-none w-[17.5rem] max-w-[86vw] overflow-y-auto border-r border-border bg-background p-0 text-text backdrop:bg-ink/40"
      >
        <div className="flex min-h-full flex-col gap-3.5 px-4 py-5">
          <div className="flex items-center justify-between gap-3">
            <LogoWordmark size={LOGO_SIZE} markClassName="text-gold-bright" />
            <button
              type="button"
              onClick={close}
              className="press inline-flex h-touch w-touch items-center justify-center rounded-md border border-border text-text"
            >
              <CloseIcon size={ICON_SIZE} />
              <span className="sr-only">Close menu</span>
            </button>
          </div>

          <WorkspaceSwitcher
        name={facts.workspaceName}
        subtitle={facts.workspaceSubtitle}
        logoUrl={facts.workspaceLogoUrl}
        canEditLogo={facts.canEditLogo}
      />

          <UploadButton onNavigate={close} />

          <StudioNav onNavigate={close} reviewCount={facts.reviewCount} />

          <div className="flex-1" />

          {/* The same footer as the sidebar (D183). */}
          <SidebarFooter facts={facts} onNavigate={close} />
        </div>
      </dialog>
    </header>
  )
}
