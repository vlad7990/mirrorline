'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { CreditCard, EllipsisVertical, LogOut, Settings } from 'lucide-react'

import Image from 'next/image'

import { signOut } from '@/app/(auth)/actions'
import { removeAvatar, uploadAvatar } from '@/app/app/(studio)/profile-image-actions'
import type { ShellUser } from '@/lib/studio/shell'

import { ImageUploadControl } from './image-upload-control'
import { ThemeSwitch } from './theme-switch'

/**
 * Who is signed in, and the three things a person does with that (D183):
 * their settings, the plans, and signing out. The theme lives here too — it is
 * chosen once, and it had the sidebar footer's best spot to itself.
 *
 * **Sign out had no button anywhere in the studio** before this. The server
 * action existed (`app/(auth)/actions.ts`); nothing called it.
 *
 * A disclosure, like the workspace switcher above it, and for the same reason:
 * `aria-expanded` plus a labelled group of real links and buttons promises only
 * what it delivers. It opens upward, because it sits at the bottom of the
 * frame.
 */

const ICON = 16

export function AccountMenu({ user }: { readonly user: ShellUser | null }) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!isOpen) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && containerRef.current?.contains(target)) return
      setIsOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  const name = user?.name ?? 'Your account'
  const itemClass =
    'flex min-h-touch w-full items-center gap-2.5 rounded-md px-3 text-left text-label text-text hover:bg-surface-subtle'

  return (
    <div ref={containerRef} className="relative">
      {isOpen ? (
        <div
          id={menuId}
          role="group"
          aria-label="Account"
          className="absolute right-0 bottom-full left-0 z-20 mb-1.5 flex flex-col gap-1 rounded-lg border border-border bg-surface p-1"
        >
          {/* D185: the photo shown on this card. */}
          {user !== null ? (
            <div className="border-b border-border pb-1">
              <ImageUploadControl
                noun="photo"
                hasImage={user.avatarUrl !== null}
                uploadAction={uploadAvatar}
                removeAction={removeAvatar}
              />
            </div>
          ) : null}
          <Link href="/app/settings" className={itemClass} onClick={() => setIsOpen(false)}>
            <Settings aria-hidden="true" size={ICON} className="text-text-muted" />
            Settings and billing
          </Link>
          <Link href="/pricing" className={itemClass} onClick={() => setIsOpen(false)}>
            <CreditCard aria-hidden="true" size={ICON} className="text-text-muted" />
            Plans and pricing
          </Link>
          <div className="px-2 py-1.5">
            <p className="m-0 pb-1.5 text-caption text-text-muted" aria-hidden="true">
              Theme
            </p>
            <ThemeSwitch />
          </div>
          <form action={signOut} className="border-t border-border pt-1">
            <button type="submit" className={itemClass}>
              <LogOut aria-hidden="true" size={ICON} className="text-text-muted" />
              Sign out
            </button>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-border bg-background px-2 py-2 text-left transition-colors hover:border-border-strong"
      >
        <span
          aria-hidden="true"
          className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-caption font-semibold text-on-accent-soft"
        >
          {user?.avatarUrl ? (
            // A short-lived signed URL from the private bucket (D185), so the
            // optimiser is skipped: it would cache an address that expires.
            <Image src={user.avatarUrl} alt="" fill sizes="32px" unoptimized className="object-cover" />
          ) : (
            (user?.initials ?? '·')
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-caption font-semibold text-text">{name}</span>
          {user?.email ? (
            <span className="truncate text-caption text-text-muted">{user.email}</span>
          ) : null}
        </span>
        <EllipsisVertical aria-hidden="true" size={ICON} className="shrink-0 text-text-muted" />
        <span className="sr-only">Account menu</span>
      </button>
    </div>
  )
}
