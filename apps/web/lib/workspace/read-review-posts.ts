/**
 * Scheduled posts with status `needs-review`, as the signed-in user so RLS
 * scopes them (D183). Null is "could not read", never "nothing waiting".
 */

import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import { toReviewPost, type ReviewPost, type ReviewPostRow } from './review-posts'

export async function readPostsNeedingReview(): Promise<readonly ReviewPost[] | null> {
  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('id, platform, title, scheduled_date, scheduled_time24')
    .eq('status', 'needs-review')
    .order('scheduled_date', { ascending: true })
    .order('scheduled_time24', { ascending: true })

  if (error) return null

  return ((data ?? []) as ReviewPostRow[]).map(toReviewPost)
}
