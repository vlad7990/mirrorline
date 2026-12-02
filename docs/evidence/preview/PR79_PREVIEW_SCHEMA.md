# PR #79 · preview migration validation — what the secrets fixed, and what they did not

Written 1 December 2026, after the owner configured the three preview secrets
and authorised a rerun of PR #79's required checks.

**No secret value was read, printed or recorded here.** The only
credential-derived datum below is the four-character suffix the workflow prints
itself, by design, as its own proof of targeting.

---

## The run

| | |
|---|---|
| Pull request | **#79** — `feat/validate-once`, D168, **carries a migration** |
| Head evaluated | **`cd4cbe1797550937ef5fa4cb983dbc6ca69b86c1`** |
| Workflow run | **46675772699** (CI), rerun in full at **22:33 UTC** |
| `preview-schema` job | **143049419318** |

The original run started **15:09:46Z**. The three preview secrets were created
**21:19:32Z**, **22:18:12Z** and **22:19:59Z** — six to seven hours *after* it.
The first failure was therefore an artefact of timing and proved nothing about
the credentials; the rerun is the first run that could.

## Secret names: the workflow references exactly the three that were set

Verified by reading `.github/workflows/ci.yml` (job `preview-schema`,
lines 272–283) against `gh secret list`. Names only.

| Workflow reads | Mapped to CLI variable | Present in repo |
|---|---|---|
| `secrets.SUPABASE_PREVIEW_ACCESS_TOKEN` | `SUPABASE_ACCESS_TOKEN` | ✅ 2026-12-01T22:18:12Z |
| `secrets.SUPABASE_PREVIEW_DB_PASSWORD` | `SUPABASE_DB_PASSWORD` | ✅ 2026-12-01T22:19:59Z |
| `secrets.SUPABASE_PREVIEW_PROJECT_REF` | `PREVIEW_REF` | ✅ 2026-12-01T21:19:32Z |

No production credential is referenced by this job other than
`SUPABASE_PRODUCTION_PROJECT_REF`, which it reads **only to refuse to run if
the two refs are equal**. Nothing in production was modified.

## The target is the approved preview project, confirmed three independent ways

1. **The repository declares it.** `supabase/config.toml:17` —
   `project_id = "qypakxvxnjmsvxmxiynf"`, with a comment stating the file holds
   no secret because a project ref is not one.
2. **The workflow's guard agreed with it.** The job logged
   `Preview ref ends ...iynf, and is not the production ref.` —
   `qypakxvxnjmsvxmxiynf` ends `iynf`, and the guard is a direct comparison
   against `SUPABASE_PRODUCTION_PROJECT_REF`, not a convention.
3. **The CLI named the project.** `supabase migration list` printed
   `Target: project mirrorline-preview (***)`. The `· production` that follows
   on that line is the *Supabase branch* within that project — Supabase's
   default branch is called `production` — not our production project.

The production ref is pinned separately in the same workflow
(`PRODUCTION_REF: uvwedufzjldfahlqtisk`, e2e guard) and is a different value.

**Independent confirmation of the target therefore holds.** The MCP-connected
Supabase account in this session lists five projects, none of them Mirrorline's,
so the dashboard was *not* a usable second source; the three above are.

## What passed

| Job | Result | Covers |
|---|---|---|
| `changes` | ✅ success | `code=true`, `migrations=true` |
| `verify` | ✅ success | lint · typecheck · **unit tests** · build · licence-check · **migration-safety (additive-only gate)** |
| `pipeline` | ✅ success | Python suite |
| `Vercel Preview Comments` | ✅ success | |

Inside `preview-schema` itself, before the failure:

- ✅ the ref guard (above)
- ✅ `node scripts/migration-safety.mjs` — the additive-only gate, same gate the
  label path runs
- ✅ `supabase link --project-ref "$PREVIEW_REF"` → `Finished supabase link.`

## What failed, and why — the actual failure

```
Run supabase migration list --remote
Target: project mirrorline-preview (***) · production
IPv6 is not supported on your current network
Run supabase link --project-ref *** to setup IPv4 connection.
##[error]Process completed with exit code 1.
```

**This is not a credential fault and not a workflow fault.** It is a property
of the preview *project*:

- GitHub-hosted runners are IPv4-only. Supabase documents this explicitly,
  naming GitHub Actions in its list of platforms that "only accept IPv4
  connections" (`/docs/guides/platform/ipv4-address`).
- The direct endpoint `db.<ref>.supabase.co` resolves to **IPv6 only**, unless
  the project has the **dedicated IPv4 add-on**
  (`/docs/guides/database/connecting-to-postgres`: *"The direct endpoint is on
  IPv6, or on IPv4 if the project has the IPv4 add-on."*).
- `supabase migration list` / `db push` use the **direct** connection.

The same three steps — `link`, then `migration list --remote` — run against
**production** in `migrate-on-label.yml`, `migrate-production.yml` and
`production-schema-check.yml`, and they work: *Production schema check*
succeeded on `main` at **22:28:59Z**, five minutes before this failure, on
identical code. The only variable left is the project, which means
**production has IPv4 reachability and `mirrorline-preview` does not.**

### Consequence for the required checks

`e2e` declares `needs: [changes, preview-schema]` (D136 — a browser suite run
against a stale schema proves nothing). `preview-schema` failing therefore
**skips `e2e`**, and the two browser tests PR #79 adds have still never
executed:

- `the review panel lists the brief, unchecked, and names the cost`
- `pressing the check with no key refuses, and spends nothing`

Both are in `e2e/report-route.spec.ts`. They are **not yet evidence of
anything.** They were skipped, not passed.

## The two remedies, and why this is the owner's call

| | Remedy | Cost | Fidelity to production |
|---|---|---|---|
| **A** | Enable the **IPv4 add-on** on `qypakxvxnjmsvxmxiynf` (Add-ons settings, or Management API `PATCH /v1/projects/{ref}/billing/addons`, `addon_variant: ipv4_default`) | **$4/month** ($0.0055/hr, Pro plan; *not* covered by the Spend Cap) | **Identical** — preview then connects exactly as production does |
| **B** | Change the `preview-schema` job to connect through the **Supavisor shared pooler in session mode** (`aws-[region].pooler.supabase.com:5432`, user `postgres.<ref>`), which is IPv4 on every tier, passed via `--db-url` | **$0** | Diverges — preview would validate over a connection path production never uses |

**Not chosen unilaterally.** A is new recurring spend; B rewires how a database
credential is assembled inside CI, on every pull request, and would have to
construct a URL containing the database password. Both are the owner's
decision, and B's merge would fall near non-negotiable 11's secrets exception
in any case.

Neither remedy weakens a control. Under both, `preview-schema` still runs the
additive-only gate, the ref guard, the dry run, the push and the drift check.
**Nothing here was bypassed, and no control was relaxed to make a check pass.**

## Migration rollback and recovery assessment

Read from `supabase/migrations/20261201150000_brand_validations.sql` on
`cd4cbe1`:

- **Additive only, and gated.** Two `create table if not exists`
  (`brand_validations`, `brand_reviews`), one `security definer` function. No
  `drop table`, no column drop, no type change on an existing column.
  `pnpm migration-safety` passed inside `verify` **and** inside
  `preview-schema` on this head.
- **Re-runnable.** `if not exists` on both tables and
  `drop policy if exists` before each `create policy`, so a half-applied push
  can be re-pushed rather than repaired by hand.
- **Rollback is a drop of two new tables.** Nothing existing is altered, so
  reverting the code leaves two unused tables behind rather than a broken
  schema. No data migration to reverse.
- **Recovery if a push half-applies** is already built in: the final step
  (`scripts/migration-drift.mjs`) fails the job when preview does not hold
  every migration in the tree, which is what makes a partial push loud.

### Isolation and RLS, as written in that migration

| Control | Line | Mechanism |
|---|---|---|
| Workspace isolation | 66, 130 | `workspace_id uuid not null references public.workspaces (id) on delete cascade` on both tables |
| RLS on | 252–253 | `enable row level security` on both tables |
| Read scoped to members | 257–269 | `using (public.is_member_of(workspace_id))` on both select policies |
| Clients cannot write | 274–275 | `revoke insert, update, delete ... from authenticated, anon`; `grant select` only |
| Writes go through one audited path | 162, 280–282 | `security definer` `record_brand_review(...)`, `revoke all` then an explicit `grant execute` |
| No duplicate paid validation | 88 | `unique (report_id, brief_revision, brand_revision, policy_version)` — the constraint *is* the idempotency protection, so a repeated report read or PDF render cannot buy a second validation |
| A review cannot outlive its revision | 148 | the review's FK references `brand_validations` by its **whole revision key**, not by id |

These are **static and unit-level** facts: `verify` passed on this head, which
includes `brand-validation.test.ts`, `brand-validation-run.test.ts`,
`review-state.test.ts`, `review-result.test.ts` and
`read-report-view.test.ts`. They are **not** a substitute for the live preview
proof, which remains outstanding, and the RLS policies above have **not** been
exercised against a real database on this head.

---

# Part two — the add-on worked, and uncovered a second, unrelated failure

Added later the same evening, after Vlad chose remedy A and enabled the IPv4
add-on on `qypakxvxnjmsvxmxiynf`.

## Correction to Part one

Part one said *"production has IPv4 reachability and `mirrorline-preview` does
not."* **The production half of that was wrong.**

```
dig +short A    db.uvwedufzjldfahlqtisk.supabase.co   →  (nothing)
dig +short AAAA db.uvwedufzjldfahlqtisk.supabase.co   →  2600:1f10:4d85:4405:0:88df:7b64:c084
```

Production has **no A record**, yet *Production schema check* genuinely
connects: its log prints a complete migration table and names
`mirrorline-production`. It is not passing vacuously either — the gate variable
`PRODUCTION_MIGRATIONS_ENABLED` is `true`, and `scripts/migration-drift.mjs`
exits 1 on empty input, which was verified by running it with empty stdin. So
production reaches its database from an IPv4-only runner by **some route other
than a dedicated IPv4 address** — the Supavisor pooler being the obvious
candidate.

What Part one got right is the part that mattered: preview's *direct* endpoint
was IPv6-only, and that is what blocked it.

```
dig +short A    db.qypakxvxnjmsvxmxiynf.supabase.co   →  100.29.255.91
dig +short AAAA db.qypakxvxnjmsvxmxiynf.supabase.co   →  (nothing)
```

The add-on is live and did exactly what it promises — the AAAA record is gone,
an A record is there, and `supabase migration list --remote` succeeded against
preview for the first time.

**But the add-on may not have been strictly necessary.** Preview and production
now reach their databases by *different* routes, which is less alike than
before rather than more. Whether the $4/month stays is Vlad's call with that
correction in hand; nothing here depends on it either way now that it is on.

## What the IPv4 add-on fixed

Run **46675772699** rerun, job **143061841850**, head `cd4cbe1` unchanged:

| Step | Before | After |
|---|---|---|
| `supabase link` | ✅ | ✅ |
| additive-only gate | ✅ | ✅ |
| `supabase migration list --remote` | ❌ `IPv6 is not supported` | ✅ **full table printed** |
| `supabase db push --remote --dry-run` | never reached | ❌ **new failure, below** |

## The second failure — real drift, from another open pull request

```
DRY RUN: migrations will *not* be pushed to the database.
Remote migration versions not found in local migrations directory.

  supabase migration repair --status reverted 20261125183653 --remote
```

The migration list shows it plainly — one remote-only row, and our own
migration unapplied:

```
 Local            | Remote           | Time (UTC)
 ` `              | `20261125183653` | `2026-11-25 18:36:53`
 `20261201150000` | ` `              | `2026-12-01 15:00:00`
```

`20261125183653` exists in exactly one place in this repository:
`origin/feat/video-v5-slice-1` → `supabase/migrations/20261125183653_video_pipeline.sql`
— **PR #44**, the VIDEO PIPELINE slice, open since 25 November and currently
`CONFLICTING` against `main`.

Verified directly against preview with the service-role key, status codes only,
no row data read:

| Table | Preview | Means |
|---|---|---|
| `video_assets` | **HTTP 200** | PR #44's migration **was applied** to preview |
| `transcripts` | **HTTP 200** | ″ |
| `renders` | **HTTP 200** | ″ |
| `brand_validations` | **HTTP 404** | PR #79's migration has **never** been applied |
| `brand_reviews` | **HTTP 404** | ″ |
| `niche_reports` | **HTTP 200** | pre-existing, for contrast |

### Why this is structural, not a one-off

`preview-schema` runs `db push --remote --yes` on **every** pull request
against **one** preview database. `db push` refuses while the remote ledger
holds a version the tree lacks — correctly, because that is real drift. So the
first pull request whose migration reaches preview **blocks every other open
pull request** until it merges. PR #44 has held that position since
25 November; #79 inherited the symptom as an unrelated-looking red check.

Full reasoning, and the decision taken, in **D170**.

## Status

**BLOCKED** on a preview ledger repair that only Vlad can run.

### What Vlad runs — preview only, two commands

```bash
supabase link --project-ref qypakxvxnjmsvxmxiynf
supabase migration repair --status reverted 20261125183653 --remote
```

- It names the **preview** ref explicitly. Production is never addressed.
- `--status reverted` **deletes no table, column or row.** It removes one row
  from preview's migration ledger. The three video tables stay exactly where
  they are.
- It is safe to leave those tables because **PR #44's migration is
  idempotent** — `if not exists` on all three tables and all five indexes,
  `create or replace function`, `drop policy if exists` before each
  `create policy`. When #44 is rebased, its own `preview-schema` re-applies it
  without error and the ledger row returns.
- Then rerun PR #79's checks. Nothing else needs to change.

**Claude cannot run it:** the preview access token and database password exist
only as GitHub Actions secrets, and the locally authenticated Supabase CLI is
signed into a different account with no Mirrorline project in it.

### What was explicitly *not* done

- No `migrate-production` label; no auto-merge on #79.
- **The drift check was not relaxed.** Dropping it, or passing a flag that
  tolerates remote-only versions, would have turned this red check green by
  deleting the only mechanism that reports preview and the tree disagreeing.
- **No automatic repair step was added to the migration workflow.** A step that
  deletes ledger rows whenever they are inconvenient is the same hole wearing a
  friendlier face.
- Production credentials, production configuration and the migration workflow
  are untouched.

---

## Status of Part one's question

Resolved: remedy **A** was chosen by Vlad and is in effect.

Where each acceptance item stands after the IPv4 add-on — superseded by the
table at the very end of this file, kept here as the Part-one snapshot:

- preview database connection — ❌ failed (IPv6)
- preview migration execution — ❌ never ran
- preview-schema validation — ❌ never ran
- the two browser tests — ❌ skipped, not passed
- all required checks passing — ❌ `preview-schema` red, `e2e` skipped

PR #79 carries a migration, so it is not auto-mergeable in any case: it merges
only by Vlad adding `migrate-production`, and that label checks the head's
checks are green. It cannot be applied while `preview-schema` is red.

---

# Acceptance evidence — every item, as it actually stands

Head `cd4cbe1797550937ef5fa4cb983dbc6ca69b86c1`, run **46675772699**,
`preview-schema` job **143061841850**.

| # | Asked for | Status | Evidence |
|---|---|---|---|
| 1 | IPv4 connectivity and resolution for preview | ✅ **verified** | `dig A` → `100.29.255.91`; `dig AAAA` → empty. The add-on swapped the record as documented |
| 2 | Rerun #79's required checks on the existing secrets | ✅ **done** | run `46675772699` rerun in full; secrets unchanged, none read |
| 3 | Migration targets `mirrorline-preview` exclusively | ✅ **verified 4 ways** | `config.toml:17` = `qypakxvxnjmsvxmxiynf`; guard logged `ends ...iynf, and is not the production ref`; CLI printed `Target: project mirrorline-preview`; the ref-equality guard would have aborted otherwise |
| 4 | Execute the authorised preview migration workflow | ✅ **executed** | unmodified `preview-schema`; reached link → list → dry-run |
| 5 | Migration execution, schema validation, drift checks | ❌ **blocked** | `db push --dry-run` refused: remote holds `20261125183653`, absent from the tree. `brand_validations`/`brand_reviews` → **404** on preview |
| 6 | The two previously skipped browser tests | ❌ **still skipped** | `e2e` declares `needs: preview-schema`; skipped again. **Not passed** |
| 7 | Live workspace isolation, RLS, revision-bound validation | ❌ **not live-verified** | the tables do not exist on preview yet. Static/unit evidence only — see the Part-one table |
| 8 | Repeated reads / PDF generation buy no extra validation | ❌ **not live-verified** | the protecting `unique (report_id, brief_revision, brand_revision, policy_version)` is real in the migration source but **unapplied** on preview |
| 9 | Migration acceptance evidence + rollback assessment | ✅ **provided** | Part one's rollback/recovery section and RLS table; additive-only gate passed in `verify` **and** in `preview-schema` |
| 10 | PR #83 merged, D170–D189 registered | ⚠️ **partly** | the allocation is registered in `CLAUDE.md`; **#83 has not merged** — CI never triggered for its branch, so its required checks never arrived and auto-merge cannot fire |

Items 5–8 share **one** cause and **one** fix: the ledger repair above. None of
them was marked green by relaxing anything.
