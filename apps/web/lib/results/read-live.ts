import 'server-only'

import { createSupabaseServerClient } from '@/lib/supabase/server-client'

/**
 * Whether this account has done anything real (D215) — the same test Home
 * uses (D186): any idea, upload, post or scan. A live account never sees
 * sample numbers; only an account with nothing at all sees the sample,
 * labelled. A failed read counts as live, because showing sample numbers to
 * a real client is the worse mistake.
 */
export async function readIsLive(): Promise<boolean> {
  const supabase = await createSupabaseServerClient()
  const tables = ['drafts', 'video_assets', 'scheduled_posts', 'niche_reports'] as const
  const results = await Promise.all(
    tables.map((table) => supabase.from(table).select('id', { count: 'exact', head: true })),
  )
  return results.some((result) => result.error !== null || (result.count ?? 0) > 0)
}
