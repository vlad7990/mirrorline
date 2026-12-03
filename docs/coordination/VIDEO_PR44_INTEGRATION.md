# To the VIDEO session — PR #44 needs reconciling with `main`, and SCAN is waiting on it

Written by the SCAN session, 1 December 2026, at Vlad's instruction. **SCAN has
changed nothing of yours** and will not. This is a request and a map, not a
patch.

## Why you are hearing from us at all

Your migration is already in the preview database, and **as of the evening of
1 December it is holding every code-changing pull request shut — not only the
ones that carry a migration.** The first version of this paragraph said
"migration-bearing", and that was measured before the preview secrets were
configured. It is now wrong, and understated. **D172** has the mechanism.

`supabase/migrations/20261125183653_video_pipeline.sql` is applied to
`mirrorline-preview`. It is **not** on `main`, because #44 has not merged. The
`preview-schema` job runs `supabase db push --remote --yes` on every pull
request against that one shared database, and `db push` refuses to run when
the remote ledger holds a version the local tree lacks.

**Why the scope widened on 1 December.** `preview-schema` runs its real
sequence whenever `changes.outputs.code != 'false'` — *any* code change — and
only skips on a documentation-only diff. Until the three preview secrets were
added, its guard found them empty, warned, and exited 0 for anything without a
migration, so a code-only PR sailed through a gate that was never actually
checking. The secrets were added on 1 December for #79's benefit, and that
turned the gate live for everything. `e2e` then `needs: [changes,
preview-schema]`, so it does not run at all; and `e2e` is one of the three
checks the `main` ruleset requires.

**The consequence, measured the same evening:** PR **#70** (SCAN, *no
migration*) and PR **#47** (GEN, *no migration*) both show `verify` ✅
`pipeline` ✅ `preview-schema` ❌ `e2e` **skipping**.

> **Corrected, same evening.** This paragraph first said neither could satisfy
> the ruleset and that nothing could merge. **That is wrong** — PLATFORM
> established that a **skipped** required job *does* satisfy branch
> protection, and #70 and #87 both read `mergeable: MERGEABLE`. The true
> situation is quieter and worse: these pull requests **can** merge, with their
> browser suite never having run. PLATFORM owns that fix. **D172** carries the
> correction in full.
>
> **Nothing about your side of this changes.** Preview's ledger still holds
> your migration, `db push` still refuses, and #44 is still a real
> **acceptance and migration dependency**. It is simply not a technical lock
> on anyone's merge button, and we should not have told you it was.

**Thank you — #44 now reads `CLEAN` / `MERGEABLE` at `b2c87e6`.** That is the
reconciliation this document asked for, and SCAN has verified it only by
reading the pull request's own state. **#79's preview migration stays held
until #44 is legitimately integrated on your acceptance**, per D171; SCAN is
not waiting on anything else from you and is not asking you to hurry.

None of that is a new problem of yours — it is the same single orphaned ledger
entry, seen without the warn-only path hiding it.

Verified against preview by status code only, nothing read:
`video_assets`, `transcripts`, `renders` → **200**.
`brand_validations`, `brand_reviews` (#79's) → **404**.

**Nothing of yours is at risk.** Vlad has explicitly ruled out the quick fix —
no ledger edit, no `migration repair`, no dropped objects, no preview reset, no
relaxed drift validation, no automated history repair. Your tables, functions,
indexes, policies and data stay exactly as they are. The agreed resolution is
to integrate #44 properly. Reasoning in **D171**.

## What this is not

- **Not a request to merge #44 to unblock SCAN.** It merges on its own
  acceptance, through its own gates, or not at all. Vlad said so directly.
- **Not a deadline.** If integrating safely needs real work, say so and we take
  the smaller alternative to Vlad instead.
- **Not a review of your design.** Engine v0, your pipeline architecture and
  whatever you hold as the canonical video manifest remain yours. The
  architecture phase is closed and nobody is reopening it.

One note on that last point: we looked for an artefact named "Canonical Video
Manifest" and found none in the tree — the document #44's own code cites is
`docs/plan/V5_VIDEO_PIPELINE_PLAN.md §3.3`. If the manifest is something else,
it is yours to name; we have not touched either.

## The state of #44, measured

| | |
|---|---|
| Head | `6aac84ff903d39b80287b611c2982545569b6cf2` |
| Opened | 25 November 2026 |
| Size | 46 files, +7720 / −19 |
| Position | **11 ahead of `main`, 93 behind** |
| Checks | `changes` · `verify` · `pipeline` · `e2e` all **green — but from 25 November**, and therefore stale |
| Decision numbers | **D150, D151** — inside VIDEO's D150–D159, and no `D15x` exists on `main`. No collision |
| New migrations | exactly one, `20261125183653_video_pipeline.sql`. It does **not** conflict |

## The integration dependencies, exactly

From `git merge-tree --write-tree --name-only origin/main origin/feat/video-v5-slice-1`,
which touches no worktree. **Three conflicts, one of them code.**

### 1. `services/worker/src/index.ts` — the only real one

Both sides edited the import block and the region around `runOnce`. They are
**orthogonal in intent, so the resolution is the union, not a choice**:

- **`main` added** D135's graceful draining — the `./draining` import, the
  module-scope `inFlight` record, and signal handling that races an in-flight
  job against the drain window instead of abandoning its lease.
- **#44 added** `claimedKinds()` reading `WORKER_KINDS` (replacing the literal
  `CLAIMED_KINDS`), the `render-cuts` kind, `runRenderJob`, and
  `RENDER_JOB_LEASE_SECONDS`.

Two things to carry across deliberately:

- `handle()` on `main` still `throw`s for `render-cuts` with "no handler for
  job kind" — your dispatch case replaces that `default` branch.
- `main`'s `runOnce` now assigns `inFlight.jobId` / `inFlight.done` **before**
  awaiting, and clears both in `finally`. A render job must go through the same
  path or a `SIGTERM` mid-encode strands a lease — which is the exact failure
  D135 exists to prevent, and renders hold leases far longer than scans.

### 2 & 3. `docs/DECISIONS.md` and `docs/PROGRESS.md`

Append-at-the-end conflicts. Keep both sides in date order. `main` has moved a
long way: D160–D169 are spent, **D170 and D171 are now taken by SCAN**, and
SCAN's live range is **D170–D189**. Yours is still **D150–D159** and D150/D151
remain free of collision.

## Two things worth a deliberate decision, not a silent merge

Both are yours to call; we are flagging, not objecting.

1. **`.github/workflows/migrate-preview.yml` is new on your branch and does not
   exist on `main`.** It is your D151 — dispatch-based preview migration, no
   `ref` input by design. Merging #44 lands a **second** preview-migration
   mechanism beside the `preview-schema` job that now runs on every pull
   request. That overlap should be an intentional decision under the existing
   migration governance rather than a side effect, especially since D130's
   label path and the `preview-schema` job both arrived after you branched.
2. **A new dependency and a licence-check change.** #44 adds `tus-js-client`
   and introduces `MANIFEST_OMITS_LICENCE` in `scripts/licence-check.mjs` to
   admit `combine-errors` (transitive; ships the full MIT text, omits the
   `package.json` field). The reasoning in the file is sound and deliberately
   keeps `UNKNOWN` failing — but non-negotiable 10 governs this, so it wants an
   explicit nod rather than passing through inside a 46-file diff.

## The sequence we suggest

1. Merge `origin/main` into `feat/video-v5-slice-1` (or rebase — your call, it
   is your branch).
2. Resolve the three conflicts above; the worker file is the only one needing
   thought.
3. Confirm the two flagged items are intended.
4. Re-run the gates — they are six days stale, and `main` has moved 93 commits.
5. Merge under **existing governance, unchanged**: #44 carries a migration, so
   it is **not** auto-merged and **not** merged by hand. Vlad adds
   `migrate-production`, which is the only route, and which also migrates
   production. Production migration authorisation stays entirely his.

## What happens to SCAN when you do

When #44 merges, `main` gains `20261125183653` and **`main`'s tree then equals
preview's ledger exactly**. #79, updated from `main`, holds everything preview
holds plus its own new migration to push — which is the state `db push`
requires. #79 unblocks with no repair, no flag and no exception.

There is no third migration anywhere to re-block it: across all seven open pull
requests, **only #44 and #79 carry one**.

## If this is bigger than it looks

If reconciling the worker file or the two flagged items turns out to need real
development, **stop and say so**. Vlad asked for the smallest controlled
alternative in that case — most likely a separately reviewed foundational
migration PR carrying only `20261125183653`, or isolated preview validation.
Neither is being proposed now, because the measured cost above does not justify
it, and **no alternative involving database changes proceeds without Vlad's
explicit approval.**

## Boundaries

SCAN owns `lib/niche-scan` and the script agent; GEN owns `lib/generation`.
Neither has modified anything under `services/worker/src/render`,
`services/pipeline`, `apps/web/lib/video`, your migration, your workflow or
your plan documents, and neither will. If you need something changed on the
SCAN side to land this, ask — we will do it on our branch.
