/**
 * The showcase report — one real report, chosen by the owner, shown on the
 * public sample page (D180).
 *
 * The sample page cannot render `canned.ts`'s report: its briefs are
 * incomplete by design (RD-10, D179). What it can render is a real report the
 * owner has decided to publish — SPIK's, Vlad's own business, labelled as
 * such. So the page reads exactly one report, by id, from
 * `SHOWCASE_REPORT_ID`:
 *
 * - **Off unless set.** No env var, a malformed id, an unreadable row or an
 *   incomplete report all return null, and the page falls back to describing
 *   the report's sections. A public page must never fail because a showcase
 *   could not be read.
 * - **One id, read-only.** The service client bypasses row-level security, so
 *   the only input it ever sees is a uuid the owner put in the environment —
 *   never a request parameter. Nothing here writes.
 * - **Owner's decision, not ours.** Publishing a report is publishing a
 *   client's research; the env var is the act of choosing to. It is meant for
 *   the owner's own business, and the page labels it that way.
 */

import 'server-only'

import { createAgentServiceClient } from '../agents/service-client'
import { parseClientProfile, type ClientProfile } from '../workspace/client-profile'
import {
  REPORT_COLUMNS,
  hydrate,
  type ReportRow,
  type StoredNicheReport,
} from '../workspace/read-niche-report'

export const SHOWCASE_ENV = 'SHOWCASE_REPORT_ID'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ShowcaseReport {
  readonly workspaceId: string
  readonly report: StoredNicheReport
  readonly profile: ClientProfile
}

/** The id to show, or null when the showcase is off or the value is not a uuid. */
export function showcaseReportId(env: Readonly<Record<string, string | undefined>>): string | null {
  const id = env[SHOWCASE_ENV]?.trim()
  return id && UUID.test(id) ? id : null
}

export async function readShowcaseReport(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<ShowcaseReport | null> {
  const id = showcaseReportId(env)
  if (id === null) return null

  try {
    const supabase = createAgentServiceClient()

    const reportResult = await supabase
      .from('niche_reports')
      .select(`${REPORT_COLUMNS}, workspace_id`)
      .eq('id', id)
      .limit(1)
    if (reportResult.error) {
      console.error('[showcase] could not read the report', reportResult.error.message)
      return null
    }
    const row = (reportResult.data ?? [])[0] as (ReportRow & { workspace_id: string }) | undefined
    if (!row) return null

    const hydrated = await hydrate(supabase, row)
    const report = hydrated?.report ?? null
    if (report === null || report.status !== 'complete') return null

    const profileResult = await supabase
      .from('client_profiles')
      .select('brand_name, service_area, method, avoid, services, handles')
      .eq('workspace_id', row.workspace_id)
      .limit(1)
    if (profileResult.error) {
      console.error('[showcase] could not read the profile', profileResult.error.message)
      return null
    }

    return {
      workspaceId: row.workspace_id,
      report,
      profile: parseClientProfile((profileResult.data ?? [])[0] ?? null),
    }
  } catch (error) {
    // Missing service credentials in a preview, a network fault: the page
    // falls back to the section list rather than failing.
    console.error('[showcase] unavailable', error instanceof Error ? error.message : error)
    return null
  }
}
