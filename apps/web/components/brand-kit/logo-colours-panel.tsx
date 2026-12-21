import { Card } from '@mirrorline/ui'
import Image from 'next/image'

import { removeLogo, uploadLogo } from '@/app/app/(studio)/profile-image-actions'
import { ImageUploadControl } from '@/components/shell/image-upload-control'
import type { BrandColor } from '@/lib/brand-kit/kit'

/**
 * Logo and colours (D219). The logo is the workspace's own (D185) — the same
 * one the sidebar shows. Colours come from the stored kit; with none, the
 * card says so rather than showing anyone else's palette.
 */
export function LogoColoursPanel({
  logoUrl,
  canEdit,
  name,
  colors,
}: {
  readonly logoUrl: string | null
  readonly canEdit: boolean
  readonly name: string
  readonly colors: readonly BrandColor[]
}) {
  const initials = name
    .split(/\s+/)
    .map((word) => word[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <Card as="section" aria-labelledby="logo-heading" className="flex flex-col gap-4">
      <h2 className="m-0 font-heading text-subtitle text-text" id="logo-heading">
        Logo and colours
      </h2>
      <div className="flex items-center gap-4">
        {logoUrl ? (
          <Image
            alt={`${name} logo`}
            className="size-16 rounded-lg border border-border bg-surface object-contain"
            height={64}
            src={logoUrl}
            unoptimized
            width={64}
          />
        ) : (
          <span
            aria-label="No logo yet"
            className="grid size-16 place-items-center rounded-lg border border-dashed border-border font-heading text-subtitle text-text-muted"
            role="img"
          >
            {initials || '?'}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-meta text-text">{logoUrl ? 'Your logo' : 'No logo yet'}</span>
          {canEdit ? (
            <ImageUploadControl hasImage={logoUrl !== null} noun="logo" removeAction={removeLogo} uploadAction={uploadLogo} />
          ) : (
            <span className="text-caption text-text-muted">Only the workspace owner can change the logo.</span>
          )}
        </div>
      </div>

      {colors.length > 0 ? (
        <ul aria-label="Brand colours" className="m-0 grid list-none grid-cols-4 gap-2.5 p-0">
          {colors.map((color, index) => (
            <li className="swatch-in flex flex-col gap-1" key={`${color.hex}-${index}`} style={{ animationDelay: `${index * 70}ms` }}>
              <span aria-hidden="true" className="h-12 rounded-md border border-border" style={{ backgroundColor: color.hex }} />
              <span className="text-caption text-text">{color.name}</span>
              <span className="machine text-caption text-text-muted">{color.hex}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-meta text-text-muted">
          No colours yet. The Brand Builder suggests a palette from your logo, your site or a reference you like — or
          you can set them yourself.
        </p>
      )}
    </Card>
  )
}
