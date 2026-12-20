/**
 * Everything the studio frame shows about this account (D183), read once per
 * layout render as the signed-in user, so RLS decides every row.
 *
 * Each read fails on its own: a review count that could not be read hides the
 * badge, it does not take the sidebar down with it. The decisions about what
 * to print live in `lib/studio/shell.ts`, which is tested without a network.
 */

import { cache } from 'react'

import { getCurrentUser, createSupabaseServerClient } from '@/lib/supabase/server-client'
import {
  connectionSummary,
  shellUser,
  workspaceSubtitle,
  type ShellFacts,
} from '@/lib/studio/shell'

import { createAgentServiceClient } from '@/lib/agents/service-client'
import { PROFILE_IMAGES_BUCKET, isOwnPath, type ImageKind } from '@/lib/uploads/profile-images'

import { readClientProfile } from './read-client-profile'
import { getOwnedWorkspace } from './current-workspace'
import { readSocialAccountRows } from './read-social-accounts'

/** `needs-review` rows in one table, or null. Head-only: no rows travel. */
async function countNeedingReview(table: 'drafts' | 'scheduled_posts'): Promise<number | null> {
  const supabase = await createSupabaseServerClient()
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('status', 'needs-review')
  return error ? null : (count ?? 0)
}

/**
 * Clips the gate has finished with that no person has approved yet (D188):
 * the Review screen's third kind of item.
 */
async function countClipsWaiting(): Promise<number | null> {
  const supabase = await createSupabaseServerClient()
  const { count, error } = await supabase
    .from('renders')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'ready')
    .is('approved_at', null)
    .not('compliance', 'is', null)
  return error ? null : (count ?? 0)
}

/** The niche the latest scan covered — one column, not the whole report. */
async function readLatestNiche(): Promise<string | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('niche_reports')
    .select('niche')
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) return null
  const niche = (data?.[0] as { niche?: unknown } | undefined)?.niche
  return typeof niche === 'string' ? niche : null
}

/**
 * Wrapped in React's `cache`, so the layout and a page that both ask (Home's
 * header reads the review count, D184) share one set of queries per request.
 */
/** The stored image path for one owner, read as the signed-in user (RLS). */
async function readImagePath(
  table: 'profiles' | 'workspaces',
  column: 'avatar_path' | 'logo_path',
  id: string,
): Promise<string | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.from(table).select(column).eq('id', id).maybeSingle()
  if (error) return null
  const value = (data as Record<string, unknown> | null)?.[column]
  return typeof value === 'string' ? value : null
}

/** An hour is longer than any page stays open without a navigation. */
const SIGNED_URL_SECONDS = 60 * 60

/**
 * A short-lived URL for one image (D185), or null. Only for a path inside the
 * owner's own folder — see `isOwnPath` — and never throwing: a missing
 * service key or a storage hiccup shows initials, not an error page.
 */
async function signedImageUrl(
  kind: ImageKind,
  ownerId: string,
  path: string | null,
): Promise<string | null> {
  if (!isOwnPath(kind, ownerId, path)) return null
  try {
    const { data, error } = await createAgentServiceClient()
      .storage.from(PROFILE_IMAGES_BUCKET)
      .createSignedUrl(path, SIGNED_URL_SECONDS)
    return error ? null : (data?.signedUrl ?? null)
  } catch {
    return null
  }
}

export const readShellFacts = cache(async function readShellFacts(): Promise<ShellFacts> {
  const [workspace, profile, niche, drafts, posts, clips, accountRows, user] = await Promise.all([
    getOwnedWorkspace(),
    readClientProfile(),
    readLatestNiche(),
    countNeedingReview('drafts'),
    countNeedingReview('scheduled_posts'),
    countClipsWaiting(),
    readSocialAccountRows(),
    getCurrentUser(),
  ])

  // D181's order: the business's own name, then the workspace's, then neutral.
  const brand = profile.brandName?.trim()
  const named = workspace?.name?.trim()

  const [avatarPath, logoPath] = await Promise.all([
    user === null ? null : readImagePath('profiles', 'avatar_path', user.id),
    workspace === null ? null : readImagePath('workspaces', 'logo_path', workspace.id),
  ])
  const [avatarUrl, logoUrl] = await Promise.all([
    user === null ? null : signedImageUrl('avatar', user.id, avatarPath),
    workspace === null ? null : signedImageUrl('logo', workspace.id, logoPath),
  ])

  const metadataName = user?.user_metadata?.full_name
  return {
    workspaceName: brand || named || 'Your workspace',
    workspaceLogoUrl: logoUrl,
    // `getOwnedWorkspace` only answers for an owner, and only an owner may
    // set the logo (`workspaces_update_owner`).
    canEditLogo: workspace !== null,
    workspaceSubtitle: workspaceSubtitle(niche, profile.serviceArea),
    reviewCount:
      drafts === null || posts === null ? null : drafts + posts + (clips ?? 0),
    connections: connectionSummary(accountRows),
    user:
      user === null
        ? null
        : shellUser({
            fullName: typeof metadataName === 'string' ? metadataName : null,
            email: user.email ?? null,
            avatarUrl,
          }),
  }
})
