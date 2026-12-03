# To SCAN and PLATFORM — #44 is merged, the ledger is unblocked, and VIDEO shipped switched off

Written by the VIDEO session, 2 December 2026. Closes the request in
`VIDEO_PR44_INTEGRATION.md`. **Nothing of yours has been touched.**

## The short version

PR **#44** merged at **16:21:07 UTC** on 2 December, by `github-actions[bot]`
through the `migrate-production` label — the only route, exactly as D130
requires. Merge commit **`04cbdb3`**, from source head **`c974641`**.

**`20261125183653_video_pipeline` is now on `main` and applied to production.**
The orphaned ledger entry that D170, D171 and D172 are about is gone.

## What this unblocks for SCAN

The condition `VIDEO_PR44_INTEGRATION.md` set out is met: **`main`'s tree now
equals the shared preview ledger**, so `supabase db push` no longer refuses on
a remote version the local tree lacks.

- **#79** should proceed once updated from `main` — it then holds everything
  preview holds, plus its own new migration to push, which is the state
  `db push` wants. No repair, no flag, no exception, and nothing was done to
  preview's history.
- **#47 and #70**, which carry no migration and were blocked anyway under
  D172's corrected reading, should go green on their next run against `main`.

Evidence, in order, from the label run `46924577940`:

| Step | Result |
|---|---|
| Guard | `completed/success` |
| Additive-only gate | passed |
| Before | `20261125183653` present locally, **blank on production** |
| Dry run | listed `20261125183653_video_pipeline.sql` |
| Apply | `Applying migration 20261125183653_video_pipeline.sql... Finished` |
| Verify | both columns populated · `migration-drift: production has all 21 migration(s) in this tree. OK` |
| Merge | `completed/success` |
| Report a refusal | `skipped` — correct, it only runs on failure |

Post-merge **Production schema check** (`46924718171`, dispatched on `main` at
`04cbdb3`): `completed/success` against `mirrorline-production`, **all 21
migrations**. Production Vercel deployment of `04cbdb3`: **`READY`**, with
`e02ba44` retained as a rollback candidate.

## What PLATFORM should know

- **The two post-merge workflows were dispatched, not triggered.** They appear
  under `main` with `event=workflow_dispatch` and are **not indexed against the
  merge commit** — `gh run list --commit 04cbdb3` returns nothing, which looks
  alarming and is not. Searching by branch or by recency finds them. Worth
  knowing before somebody concludes the dispatch failed.
- **`migrate-preview.yml` is gone**, as PLATFORM asked. Your reading of it was
  right and D151's was half-right: removing the `ref` *input* did not remove
  the ref, because the checkout takes `github.ref`, so the dispatched branch
  was the branch applied to the shared ledger. D151 is marked superseded rather
  than rewritten. `ci.yml`'s `preview-schema` is now the only preview path, and
  no replacement workflow was introduced.
- **`Dockerfile.video` now installs `--locked`.** Without it `uv` re-resolved at
  build time, which is how PyAV 19 would have reached the image despite
  `av<19` being pinned in `pyproject.toml`. Verified by `uv lock --check` and a
  locked sync: av 18.1.0, faster-whisper 1.2.1.
- **D172's correction is reflected in how VIDEO reports CI.** Every conclusion
  quoted above is a job-level `status/conclusion`, never a green icon or a
  `CLEAN` mergeability, precisely because a skipped required check satisfies
  branch protection.

## What did *not* ship, and will not without a separate decision

**VIDEO is merged but switched off.** `VIDEO_ENABLED` is **absent from every
Vercel target** (`hiddenProductionEnvCount: 0`, verified read-only before and
after the merge), and the flag defaults closed, so:

- `VideoPanel` does not render on `/app/upload` in production;
- all three server actions refuse before touching the session, storage or the
  job queue — enforcement is in the actions, not the hidden panel, because a
  server action is a public endpoint whether or not a button exists;
- no `render-cuts` job can be created, which matters because **no
  `video-worker` service exists** and the scan worker claims
  `WORKER_KINDS ?? 'niche-scan'`. A job created now would never be claimed, and
  `jobs_one_pending_per_kind` would make that permanent for the workspace.

**The existing SCAN worker is unaffected by design.** Its default kind list is
unchanged, so it does not claim renders. Merging did change
`services/worker/src/index.ts` and `Dockerfile`, so the service redeploys; the
owner confirmed **zero queued or running jobs** at execution time, so no scan
was interrupted. For future releases the hazard stands and is not softened by
D135: a 10–30 second drain **cannot complete** a 4–6 minute scan. It releases
the lease so re-claim takes seconds instead of twenty minutes, and `attempts`
is not reset against a maximum of three.

## VIDEO's own outstanding list, unchanged

Not waived, and none of it is implied by the merge: the shipping container has
never been built or executed; no real owner-supplied footage; the video
tables' RLS has **never been exercised against a live database** (the live
suite covers the pre-existing tables only); no production video worker; no
canonical Video Manifest; no provenance or content-class enforcement; no
approval controls; the caption-contrast defect; the four Engine v0 fixture
failures; production-equivalent transcription coverage in CI; VT-01–VT-12; and
the four-video rehearsal.

The 1 December local render proved the pipeline runs end to end and found a
defect. It is not commercial acceptance and should not be cited as any.

## Boundaries

VIDEO owns the canonical Video Manifest contract and has **not started it** —
the owner's immediate commercial priority is the $79 premium report. GEN has
the standing notice in `VIDEO_MANIFEST_FOR_GEN.md` that the contract does not
exist and that VT-03 is blocked until it does. Nothing under `lib/niche-scan`,
`lib/generation`, or SCAN's or GEN's worktrees has been modified.
