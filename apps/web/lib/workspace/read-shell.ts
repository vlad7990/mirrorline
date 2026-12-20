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
export const readShellFacts = cache(async function readShellFacts(): Promise<ShellFacts> {
  const [workspace, profile, niche, drafts, posts, accountRows, user] = await Promise.all([
    getOwnedWorkspace(),
    readClientProfile(),
    readLatestNiche(),
    countNeedingReview('drafts'),
    countNeedingReview('scheduled_posts'),
    readSocialAccountRows(),
    getCurrentUser(),
  ])

  // D181's order: the business's own name, then the workspace's, then neutral.
  const brand = profile.brandName?.trim()
  const named = workspace?.name?.trim()

  const metadataName = user?.user_metadata?.full_name
  return {
    workspaceName: brand || named || 'Your workspace',
    workspaceSubtitle: workspaceSubtitle(niche, profile.serviceArea),
    reviewCount: drafts === null || posts === null ? null : drafts + posts,
    connections: connectionSummary(accountRows),
    user:
      user === null
        ? null
        : shellUser({
            fullName: typeof metadataName === 'string' ? metadataName : null,
            email: user.email ?? null,
          }),
  }
})
