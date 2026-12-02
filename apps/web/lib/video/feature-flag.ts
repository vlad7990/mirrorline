/**
 * `VIDEO_ENABLED` — the switch that keeps V5 off in production until there is
 * something behind it.
 *
 * ============================================================================
 * Why this exists at all
 * ============================================================================
 *
 * Slice 1's schema, actions and panel are finished and correct, but the
 * production **render worker does not exist yet**. Without this flag, merging
 * #44 would publish the upload panel to every workspace and give each of them
 * a dead end:
 *
 *   1. the client uploads, and real storage is consumed;
 *   2. a `render-cuts` job is queued;
 *   3. nothing ever claims it — no `video-worker` service is deployed, and the
 *      scan worker reads `WORKER_KINDS ?? 'niche-scan'`, so it will not take a
 *      render;
 *   4. `queued` and `rendering` both read to the client as "Making your
 *      video…", so it says work is happening forever;
 *   5. `jobs_one_pending_per_kind` then refuses every later attempt with "We
 *      are already making a video for you."
 *
 * One upload disables the feature permanently for that workspace while
 * claiming to be working on it. The flag is what separates *integrating* slice
 * 1 from *activating* it, so the schema can land and the behaviour cannot.
 *
 * ============================================================================
 * Closed by default, and deliberately not a `!== 'false'`
 * ============================================================================
 *
 * Absent, empty, `false`, `0`, `maybe`, a typo — **all disabled**. Only the
 * handful of spellings below turn it on. A flag that defaults open is a flag
 * that fails open the first time a deployment forgets it, which for this
 * feature means the dead end above arriving silently in production.
 *
 * ============================================================================
 * Server-only, and there is no client override
 * ============================================================================
 *
 * The name carries no `NEXT_PUBLIC_` prefix, so Next will not inline it into
 * the browser bundle and a reader cannot flip it from a devtools console. The
 * enforcement lives in the three server actions — which is where it has to be,
 * because a server action is a public endpoint whether or not a component
 * calls it, and hiding the panel protects nobody with `curl`.
 *
 * Hiding the panel is still done, for the ordinary reason that an interface
 * offering something that will be refused is a bad interface. It is the second
 * line, never the first.
 */

/** The only spellings that mean yes. Everything else means no. */
const TRUTHY: readonly string[] = ['1', 'true', 'yes', 'on']

/**
 * An environment to read the flag out of.
 *
 * A record rather than `Pick<ProcessEnv, 'VIDEO_ENABLED'>`, which makes the
 * key *required* and so rejects both `process.env` and the absent-variable
 * test — the exact condition this function exists to answer. An interface with
 * one optional key does not work either: `ProcessEnv` reaches it only through
 * an index signature, and TypeScript's weak-type check refuses a type whose
 * properties are all optional. A record accepts both and still types the read.
 */
export type VideoFlagEnv = Readonly<Record<string, string | undefined>>

/**
 * Is the V5 video pipeline switched on for this process?
 *
 * The environment is a parameter so the boundary tests can state the case they
 * are testing instead of mutating `process.env` and racing each other.
 */
export function isVideoEnabled(env: VideoFlagEnv = process.env): boolean {
  const raw = env.VIDEO_ENABLED

  if (typeof raw !== 'string') return false

  return TRUTHY.includes(raw.trim().toLowerCase())
}

/**
 * What a client is told when the feature is off.
 *
 * It does not say "disabled", "flag" or "coming soon". The first two are our
 * vocabulary rather than theirs, and the third is a promise with a date in it
 * that nobody has agreed to. It says the thing that is true: this account
 * cannot do it yet, and nothing was taken from them in the attempt.
 */
export const VIDEO_DISABLED_MESSAGE =
  'Sending your own footage is not switched on for this account yet.'
