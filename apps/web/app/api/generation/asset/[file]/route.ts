/**
 * One generated scene's bytes, for a dev screen to put in a `<video>`.
 *
 * ============================================================================
 * Why this route exists at all
 * ============================================================================
 *
 * `GeneratedAsset.location` is a path on this machine. A browser cannot open
 * one, and a route that passed it to `createReadStream` would let whatever
 * produced the asset choose any file on disk. So the screen never sees a path:
 * it sees a **name**, validated against the only shape our two builders
 * produce, and the path is rebuilt here from the configured directory.
 * `asset-file.ts` holds that logic, and `cutPath()` made the same argument
 * first.
 *
 * ============================================================================
 * Three gates, in this order, each cheaper than the next
 * ============================================================================
 *
 * 1. **The flag.** `GENERATION_ENABLED` off means this route does not exist, so
 *    it answers 404 rather than 403 — a deployment that has not turned
 *    generation on should not advertise that it could.
 * 2. **A session.** `/api/*` is outside `isProtectedPath`, which covers `/app`
 *    and nothing else, so the middleware does not stand in front of this. The
 *    check has to be here, and `getUser()` rather than `getSession()` for the
 *    reason `export/route.ts` gives: the token is verified rather than
 *    believed.
 * 3. **The name.** Then, and only then, a stat.
 *
 * ============================================================================
 * A fourth gate, and the paragraph it replaced
 * ============================================================================
 *
 * This header used to carry a limitation: *"a signed-in member of one workspace
 * can fetch another workspace's generated scene if they know the name"*. That is
 * no longer true, and the correction is the fourth gate below —
 * `ownedWorkspaceAuthority()` resolves the asker's workspace from the session
 * and the path is rebuilt under **that** workspace's directory. Nothing in the
 * request names a workspace, so there is no identifier to forge.
 *
 * **What is still true, and must not be read as more than it is.** Ownership
 * here is filesystem layout rather than a row: there is no per-asset provenance
 * record anywhere, `agent_runs` stores the run and not the file, and anything
 * with filesystem access bypasses the scheme entirely. The authoritative answer
 * remains the VIDEO session's storage bucket and its RLS review; when that
 * lands, the stored content class replaces this route's most-restrictive
 * assumption and the directory scheme should be **deleted** rather than kept
 * alongside it.
 */

import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'

import { NextResponse } from 'next/server'

import {
  assetContentType,
  generatedAssetPath,
  isServableAssetName,
} from '@/lib/generation/asset-file'
import { checkDestination } from '@/lib/generation/content-class'
import { isGenerationEnabled } from '@/lib/generation/flag'
import { ownedWorkspaceAuthority } from '@/lib/generation/owned-authority'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'

/** `node:fs`, so not the edge. An edge runtime fails at request time. */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Larger than any scene we ask for, and small enough to be a sanity check.
 *
 * `MAX_CLIP_SECONDS` is 6 and `Resolution` tops out at 720p, so a generated clip
 * is single-digit megabytes. A file over this ceiling sitting in the generation
 * directory is not one of ours, however well-formed its name is.
 */
const MAX_ASSET_BYTES = 32 * 1024 * 1024

/** The same answer for every refusal, so none of them is informative. */
function notFound() {
  return NextResponse.json({ error: 'no generated scene by that name' }, { status: 404 })
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!isGenerationEnabled()) return notFound()

  const supabase = await createSupabaseServerClient()
  const { data: auth } = await supabase.auth.getUser()
  if (auth.user === null) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })
  }

  const { file } = await params
  if (!isServableAssetName(file)) return notFound()

  // ---------------------------------------------------------------------
  // Authorisation, which is a different question from authentication
  // ---------------------------------------------------------------------
  //
  // `getUser()` above established *who* is asking. This establishes *what
  // they may have*, and the two were previously conflated: any signed-in
  // member of any workspace could fetch any asset whose name they knew.
  //
  // The workspace is resolved **from the session**, server-side, by the same
  // helper the dev screen writes through. Nothing in the request names a
  // workspace, so there is no identifier to forge — the hole is closed by
  // the parameter not existing rather than by validating one.
  //
  // Fail closed: a user with no resolvable workspace gets the same 404 as a
  // missing file, because "we cannot establish ownership" and "there is no
  // such asset" must be indistinguishable from outside.
  const workspace = await ownedWorkspaceAuthority()
  if (workspace === null) return notFound()

  // The delivery policy, with the honest default.
  //
  // Slice 1 stores no content class alongside the bytes, so the class cannot
  // be read back — and an unknown class is treated as the most restrictive
  // one rather than waved through. `preview_only` reaching `studio-preview`
  // is exactly what this route is, so the check passes here and would refuse
  // the moment this route were reused for a delivery or an export. When
  // durable per-asset provenance lands, the stored class replaces the
  // assumption and this call site does not move.
  if (!checkDestination('preview_only', 'studio-preview').allowed) return notFound()

  const assetPath = generatedAssetPath(file, workspace)

  let size: number
  try {
    const stats = await stat(assetPath)
    if (!stats.isFile()) return notFound()
    size = stats.size
  } catch {
    // Gone, never written, or written under a different `GENERATION_OUTPUT_DIR`
    // than the one configured now. All three look alike from here, and all three
    // mean the same thing to the screen.
    return notFound()
  }

  if (size > MAX_ASSET_BYTES) return notFound()

  // Streamed rather than buffered, which costs nothing to do properly.
  //
  // No `accept-ranges`, and that is deliberate: a three-to-six second B-roll
  // clip has nothing to seek within, and the range handling it would need is
  // already written — and explained — in
  // `app/api/engine/jobs/[jobId]/cuts/[index]/route.ts`. If generated scenes
  // ever get long enough to scrub, that is the implementation to lift rather
  // than a second one to write.
  const stream = Readable.toWeb(createReadStream(assetPath)) as ReadableStream<Uint8Array>

  return new NextResponse(stream, {
    headers: {
      'content-type': assetContentType(file),
      'content-length': String(size),
      // The name is a hash of the prompt and the beat, so these bytes never
      // change under a given URL. Private, because they are a client's.
      'cache-control': 'private, max-age=3600',
    },
  })
}
