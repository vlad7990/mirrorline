/**
 * Which past decisions belong to the business this workspace is now (D191).
 *
 * A workspace can change who it is: SPIK's started life holding a dog
 * trainer's profile, and its first approval was "The UPS Truck Test". Feeding
 * that to SPIK's script agent as something "they liked" is noise at best.
 *
 * The boundary used is the niche. Decisions count when the idea came from a
 * scan of the same niche as the workspace's latest scan — which, during a
 * scan, is the scan running now. A different niche is a different business
 * context. The cost is that a client who rewords their niche starts a fresh
 * history; that is the safer of the two mistakes.
 */

export function normalizeNiche(niche: string): string {
  return niche.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export interface ReportNiche {
  readonly id: string
  readonly niche: string
}

/** The ids of reports in the same niche as the newest one (first in the list). */
export function sameNicheReportIds(newestFirst: readonly ReportNiche[]): readonly string[] {
  const latest = newestFirst[0]
  if (latest === undefined) return []
  const key = normalizeNiche(latest.niche)
  return newestFirst.filter((report) => normalizeNiche(report.niche) === key).map((r) => r.id)
}

type FromClient = { from: (table: string) => any } // eslint-disable-line @typescript-eslint/no-explicit-any

const REPORTS_CONSIDERED = 50

/**
 * Read the scope. `workspaceId` is required on the service client (the scan),
 * where RLS is not the guard; on the signed-in client it may be null and RLS
 * scopes the rows. Null on failure — callers then use no history rather than
 * all of it.
 */
export async function readScopedReportIds(
  supabase: FromClient,
  workspaceId: string | null,
): Promise<readonly string[] | null> {
  try {
    let query = supabase.from('niche_reports').select('id, niche')
    if (workspaceId !== null) query = query.eq('workspace_id', workspaceId)
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(REPORTS_CONSIDERED)
    if (error) return null
    return sameNicheReportIds((data ?? []) as ReportNiche[])
  } catch {
    return null
  }
}
