'use client'

import Image from 'next/image'
import { useEffect, useId, useRef, useState } from 'react'

import { removeLogo, uploadLogo } from '@/app/app/(studio)/profile-image-actions'
import { ChevronDownIcon } from '@/components/icons'

import { ImageUploadControl } from './image-upload-control'

/**
 * The workspace switcher at the top of the sidebar.
 *
 * DESIGN.md "Layout": "workspace switcher ("Maya Torres Coaching · Growth
 * plan")".
 *
 * **It lists the brands the portfolio lists.** This used to say "there is one
 * workspace in the demo, so the menu says so plainly rather than pretending
 * there are more" — which stopped being true the moment Portfolio shipped with
 * three. One screen claiming one workspace while another shows three is the
 * kind of disagreement nobody notices until a client does.
 *
 * Both now read `SAMPLE_PORTFOLIO`, so they cannot drift. Switching is not
 * wired, so the brands you are not in are disabled with the reason written
 * underneath, rather than quietly doing nothing when clicked.
 */

const INITIALS_COUNT = 2
/**
 * The sidebar is 240px and the switcher has to show "Maya Torres Coaching" and
 * "Growth plan" in full, as S02_Home.png does. The avatar, the two gaps, the
 * button padding and the chevron are the only things competing with the text,
 * so each is trimmed to the smallest size that still reads.
 */
const AVATAR_SIZE = 32
const CHEVRON_SIZE = 12
const SWITCHER_MIN_HEIGHT = 48

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, INITIALS_COUNT)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}

export interface WorkspaceSwitcherProps {
  /**
   * The business this account is for — the profile's brand name, then the
   * workspace's own name (D181). It used to be the demo fixture's "Maya
   * Torres Coaching · Growth plan" for every account, real ones included.
   */
  readonly name: string
  /**
   * The second line (D183): the niche the latest scan covered, then the
   * service area, then "Workspace". Never a plan — none is recorded (D181).
   */
  readonly subtitle?: string
  /** A signed URL for the business's logo (D185), or null for initials. */
  readonly logoUrl?: string | null
  /** Only the owner may change the logo. */
  readonly canEditLogo?: boolean
}

export function WorkspaceSwitcher({
  name,
  subtitle = 'Workspace',
  logoUrl = null,
  canEditLogo = false,
}: WorkspaceSwitcherProps) {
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

  const initials = initialsOf(name) || '·'

  return (
    <div ref={containerRef} className="relative">
      {/* A disclosure button, not a menu button: aria-expanded plus
          aria-controls is the whole contract, and it is one we keep. */}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center gap-1.5 rounded-lg border border-border bg-background px-2 py-2 text-left transition-colors hover:border-border-strong"
        style={{ minHeight: SWITCHER_MIN_HEIGHT }}
      >
        <span
          aria-hidden="true"
          className={[
            'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md text-caption font-bold',
            // A logo sits on sand so a dark mark on a transparent PNG still
            // reads on the ink sidebar.
            logoUrl ? 'bg-demo-sand' : 'bg-demo-teal text-demo-sand',
          ].join(' ')}
          style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
        >
          {logoUrl ? (
            <Image src={logoUrl} alt="" fill sizes="32px" unoptimized className="object-contain p-0.5" />
          ) : (
            initials
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-caption font-semibold text-text">{name}</span>
          {/* No plan line (D181). The fixture's "Growth plan" named a tier the
              v1.2 ladder retired, and no account has a plan recorded yet. */}
          <span className="truncate text-caption font-normal text-text-muted">{subtitle}</span>
        </span>
        <ChevronDownIcon size={CHEVRON_SIZE} className="shrink-0 text-text-muted" />
      </button>

      {/* SC 4.1.2: this used to claim role="menu" without ever moving focus
          into it and without arrow-key support, and its one disabled
          role="menuitem" was a <span> with no tabindex, so it could not be
          reached at all. A plain labelled group of real buttons promises only
          what it delivers: Tab walks it, Escape and an outside click close it. */}
      {isOpen ? (
        <div
          id={menuId}
          role="group"
          aria-label="Switch workspace"
          className="absolute top-full right-0 left-0 z-20 mt-1.5 rounded-lg border border-border bg-surface p-1"
        >
          <button
            type="button"
            aria-current="true"
            onClick={() => setIsOpen(false)}
            className="flex min-h-touch w-full items-center rounded-md bg-accent-soft px-3 text-left text-label text-on-accent-soft"
          >
            <span className="truncate">{name}</span>
            <span className="sr-only"> (current workspace)</span>
          </button>
          {/* The honest version of "switching is not wired" (D181): one
              account holds one business today, so a second business needs its
              own account. Said here because this is where people look for it. */}
          <p className="m-0 px-3 py-1.5 text-caption text-text-muted">
            Each account holds one business for now. To scan another business, use a separate
            account — running a scan here replaces this business’s profile.
          </p>
          <button
            type="button"
            disabled
            className="flex min-h-touch w-full items-center px-3 text-left text-meta text-text-muted"
          >
            Add workspace (coming soon)
          </button>
          {/* D185: the business's logo, for the workspace owner. */}
          {canEditLogo ? (
            <div className="border-t border-border pt-1">
              <ImageUploadControl
                noun="logo"
                hasImage={logoUrl !== null}
                uploadAction={uploadLogo}
                removeAction={removeLogo}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
