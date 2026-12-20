'use client'

import { useActionState, useRef } from 'react'
import { ImageUp, Trash2 } from 'lucide-react'

import type { ImageActionState } from '@/app/app/(studio)/profile-image-actions'
import { ACCEPTED_IMAGE_TYPES } from '@/lib/uploads/profile-images'

/**
 * Upload or remove one image (D185): the profile photo in the account menu,
 * the logo in the workspace card. Choosing a file submits it — there is no
 * second "Save" step for a picture the person can see the moment it lands.
 */

const IDLE: ImageActionState = { status: 'idle', message: null }

const ROW =
  'flex min-h-touch w-full items-center gap-2.5 rounded-md px-3 text-left text-label text-text hover:bg-surface-subtle disabled:opacity-60'

export function ImageUploadControl({
  noun,
  hasImage,
  uploadAction,
  removeAction,
}: {
  /** "photo" or "logo", for the labels. */
  readonly noun: 'photo' | 'logo'
  readonly hasImage: boolean
  readonly uploadAction: (state: ImageActionState, formData: FormData) => Promise<ImageActionState>
  readonly removeAction: () => Promise<ImageActionState>
}) {
  const [uploadState, upload, isUploading] = useActionState(uploadAction, IDLE)
  const [removeState, remove, isRemoving] = useActionState(removeAction, IDLE)
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const latest = removeState.status !== 'idle' && !isUploading ? removeState : uploadState
  const busy = isUploading || isRemoving

  return (
    <div className="flex flex-col">
      <form ref={formRef} action={upload}>
        <input
          ref={inputRef}
          type="file"
          name="image"
          accept={ACCEPTED_IMAGE_TYPES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={() => {
            if (inputRef.current?.files?.length) formRef.current?.requestSubmit()
          }}
        />
        <button
          type="button"
          className={ROW}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <ImageUp aria-hidden="true" size={16} className="text-text-muted" />
          {isUploading ? 'Uploading…' : hasImage ? `Change ${noun}` : `Upload ${noun}`}
        </button>
      </form>

      {hasImage ? (
        <form action={remove}>
          <button type="submit" className={ROW} disabled={busy}>
            <Trash2 aria-hidden="true" size={16} className="text-text-muted" />
            {isRemoving ? 'Removing…' : `Remove ${noun}`}
          </button>
        </form>
      ) : null}

      <p
        aria-live="polite"
        className={[
          'm-0 px-3 text-caption',
          latest.status === 'error' ? 'text-danger' : 'text-text-muted',
          latest.message ? 'pb-1' : '',
        ].join(' ')}
      >
        {latest.message ?? ''}
      </p>
    </div>
  )
}
