'use server'

/**
 * Upload or remove the profile photo and the business logo (D185).
 *
 * Each action works out who is asking from the session, never from the form:
 * a photo is always the signed-in user's, and a logo is always the workspace
 * that user owns. Then the service role writes the object and the column, the
 * way the video pipeline does — the bucket has no `storage.objects` policy, so
 * this is the only door.
 */

import { randomUUID } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { createAgentServiceClient } from '@/lib/agents/service-client'
import { getCurrentUser } from '@/lib/supabase/server-client'
import {
  PROFILE_IMAGES_BUCKET,
  checkImage,
  isOwnPath,
  objectPathFor,
  type ImageKind,
} from '@/lib/uploads/profile-images'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'

export interface ImageActionState {
  readonly status: 'idle' | 'saved' | 'error'
  readonly message: string | null
}

const NOT_SIGNED_IN: ImageActionState = {
  status: 'error',
  message: 'Sign in again to change this.',
}

const SAVE_FAILED: ImageActionState = {
  status: 'error',
  message: 'We could not save that image. Try again in a moment.',
}

interface Target {
  readonly kind: ImageKind
  readonly ownerId: string
  readonly table: 'profiles' | 'workspaces'
  readonly column: 'avatar_path' | 'logo_path'
}

/** Who this action is about, from the session alone. Null when nobody may act. */
async function targetFor(kind: ImageKind): Promise<Target | null> {
  if (kind === 'avatar') {
    const user = await getCurrentUser()
    return user === null
      ? null
      : { kind, ownerId: user.id, table: 'profiles', column: 'avatar_path' }
  }
  // Only the owner sets the business's logo, matching `workspaces_update_owner`.
  const workspace = await getOwnedWorkspace()
  return workspace === null
    ? null
    : { kind, ownerId: workspace.id, table: 'workspaces', column: 'logo_path' }
}

async function currentPath(target: Target): Promise<string | null> {
  const service = createAgentServiceClient()
  const { data } = await service
    .from(target.table)
    .select(target.column)
    .eq('id', target.ownerId)
    .maybeSingle()
  const value = (data as Record<string, unknown> | null)?.[target.column]
  return typeof value === 'string' ? value : null
}

/** Removes the previous object. Best effort: an orphan costs bytes, not safety. */
async function removeObject(target: Target, path: string | null): Promise<void> {
  if (!isOwnPath(target.kind, target.ownerId, path)) return
  const service = createAgentServiceClient()
  await service.storage.from(PROFILE_IMAGES_BUCKET).remove([path])
}

async function upload(kind: ImageKind, formData: FormData): Promise<ImageActionState> {
  const file = formData.get('image')
  if (!(file instanceof File)) return { status: 'error', message: 'Choose an image first.' }

  const check = checkImage(file)
  if (!check.ok) return { status: 'error', message: check.message }

  const target = await targetFor(kind)
  if (target === null) return NOT_SIGNED_IN

  try {
    const service = createAgentServiceClient()
    const previous = await currentPath(target)
    const path = objectPathFor(kind, target.ownerId, randomUUID(), check.extension)

    const stored = await service.storage
      .from(PROFILE_IMAGES_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false })
    if (stored.error) return SAVE_FAILED

    const saved = await service
      .from(target.table)
      .update({ [target.column]: path })
      .eq('id', target.ownerId)
    if (saved.error) {
      // The column still names the old image, so the new object is the orphan.
      await service.storage.from(PROFILE_IMAGES_BUCKET).remove([path])
      return SAVE_FAILED
    }

    await removeObject(target, previous)
  } catch {
    return SAVE_FAILED
  }

  revalidatePath('/app', 'layout')
  return { status: 'saved', message: kind === 'avatar' ? 'Photo updated.' : 'Logo updated.' }
}

async function remove(kind: ImageKind): Promise<ImageActionState> {
  const target = await targetFor(kind)
  if (target === null) return NOT_SIGNED_IN

  try {
    const service = createAgentServiceClient()
    const previous = await currentPath(target)
    const cleared = await service
      .from(target.table)
      .update({ [target.column]: null })
      .eq('id', target.ownerId)
    if (cleared.error) return SAVE_FAILED
    await removeObject(target, previous)
  } catch {
    return SAVE_FAILED
  }

  revalidatePath('/app', 'layout')
  return { status: 'saved', message: kind === 'avatar' ? 'Photo removed.' : 'Logo removed.' }
}

export async function uploadAvatar(
  _previous: ImageActionState,
  formData: FormData,
): Promise<ImageActionState> {
  return upload('avatar', formData)
}

export async function uploadLogo(
  _previous: ImageActionState,
  formData: FormData,
): Promise<ImageActionState> {
  return upload('logo', formData)
}

export async function removeAvatar(): Promise<ImageActionState> {
  return remove('avatar')
}

export async function removeLogo(): Promise<ImageActionState> {
  return remove('logo')
}
