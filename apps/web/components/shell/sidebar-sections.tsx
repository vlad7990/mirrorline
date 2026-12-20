'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CircleHelp, PlugZap, Upload } from 'lucide-react'

import type { ShellFacts } from '@/lib/studio/shell'

import { AccountMenu } from './account-menu'
import { openStudioCopilot } from './copilot-event'

/**
 * The pieces the desktop sidebar and the mobile drawer share (D183), so the
 * two frames cannot drift apart — the reason `StudioNav` is shared too.
 */

const ICON = 18

/**
 * Upload, as the frame's one action. It was the second nav item; it is a thing
 * you do rather than a place you go, and Home already led with it as a button.
 */
export function UploadButton({ onNavigate }: { readonly onNavigate?: () => void }) {
  const pathname = usePathname()
  const isHere = pathname === '/app/upload' || pathname.startsWith('/app/upload/')
  return (
    <Link
      href="/app/upload"
      onClick={onNavigate}
      aria-current={isHere ? 'page' : undefined}
      className="press inline-flex min-h-touch items-center justify-center gap-2 rounded-full bg-gold-gradient px-4 text-label font-semibold text-ink-900 hover:brightness-[1.06]"
    >
      <Upload aria-hidden="true" size={ICON} strokeWidth={2} />
      New upload
    </Link>
  )
}

const DOT: Record<NonNullable<ShellFacts['connections']>['tone'], string> = {
  ok: 'bg-success',
  partial: 'bg-warning',
  none: 'bg-text-muted',
}

/**
 * The footer: whether publishing can happen, where to get help, and who is
 * signed in. The connection line is hidden when the read failed — "0 of 3"
 * from a failed request would send somebody to reconnect accounts that work.
 */
export function SidebarFooter({
  facts,
  onNavigate,
}: {
  readonly facts: ShellFacts
  readonly onNavigate?: () => void
}) {
  const rowClass =
    'press flex min-h-touch w-full items-center gap-3 rounded-md px-3 text-left text-label font-medium text-text-muted hover:bg-surface-subtle hover:text-text'
  const connections = facts.connections

  return (
    <div className="flex flex-col gap-1 border-t border-border pt-3">
      {connections !== null ? (
        <Link href="/app/settings#connected-accounts" onClick={onNavigate} className={rowClass}>
          <PlugZap aria-hidden="true" size={ICON} strokeWidth={1.75} className="shrink-0" />
          <span className="flex-1 truncate">{connections.label}</span>
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${DOT[connections.tone]}`} />
          <span className="sr-only">. {connections.detail}</span>
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => {
          onNavigate?.()
          openStudioCopilot()
        }}
        className={rowClass}
      >
        <CircleHelp aria-hidden="true" size={ICON} strokeWidth={1.75} className="shrink-0" />
        <span className="flex-1 truncate">Help and Milo</span>
        <kbd className="font-sans text-caption text-text-muted">⌘K</kbd>
      </button>
      <div className="pt-2">
        <AccountMenu user={facts.user} />
      </div>
    </div>
  )
}
