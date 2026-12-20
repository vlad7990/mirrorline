/**
 * Profile photos and business logos (D185): the rules, as pure functions.
 *
 * The bucket enforces the same type and size list, so these checks exist to
 * give the person a sentence before a round trip, not to be the only guard.
 */

export const PROFILE_IMAGES_BUCKET = 'profile-images'

/** 2 MiB, matching the bucket's `file_size_limit`. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

const EXTENSION: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/** For the file input's `accept`. */
export const ACCEPTED_IMAGE_TYPES = Object.keys(EXTENSION).join(',')

export type ImageKind = 'avatar' | 'logo'

export type ImageCheck =
  | { readonly ok: true; readonly extension: string }
  | { readonly ok: false; readonly message: string }

/** Type, then size, then empty — the order a person can fix them in. */
export function checkImage(file: { readonly type: string; readonly size: number }): ImageCheck {
  const extension = EXTENSION[file.type]
  if (extension === undefined) {
    return { ok: false, message: 'Use a PNG, JPG or WebP image.' }
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: 'That image is over 2 MB. Try a smaller one.' }
  }
  if (file.size === 0) {
    return { ok: false, message: 'That file is empty.' }
  }
  return { ok: true, extension }
}

/** The folder an owner's images live in: the user for a photo, the workspace for a logo. */
export function folderFor(kind: ImageKind, ownerId: string): string {
  return kind === 'avatar' ? `avatars/${ownerId}/` : `logos/${ownerId}/`
}

/** A fresh object path, so a new image never collides with a cached old one. */
export function objectPathFor(
  kind: ImageKind,
  ownerId: string,
  id: string,
  extension: string,
): string {
  return `${folderFor(kind, ownerId)}${id}.${extension}`
}

/**
 * Whether a stored path is one this owner may be shown.
 *
 * `profiles.avatar_path` is writable by its own user through RLS
 * (`profiles_update_self`), so a hand-made request could point it at someone
 * else's object. Minting a signed URL only for paths inside the owner's own
 * folder means the worst a person can do is break their own picture.
 */
export function isOwnPath(kind: ImageKind, ownerId: string, path: string | null): path is string {
  if (path === null || path === '') return false
  const folder = folderFor(kind, ownerId)
  const rest = path.slice(folder.length)
  return path.startsWith(folder) && /^[A-Za-z0-9-]+\.(png|jpg|webp)$/.test(rest)
}
