# PR #79 — migration impact, preview ownership, acceptance criteria, release

Written 3 December 2026. **#79 has not been pushed, reopened, re-run, labelled
or triggered.** Everything below was read from the branch and from `main`; the
branch head is untouched at `cd4cbe1`.

---

## 1. Exact migration impact

`supabase/migrations/20261201150000_brand_validations.sql`, 304 lines, 21
statements. **Additive only.**

### New objects

| Object | Kind |
|---|---|
| `public.brand_validations` | table |
| `public.brand_reviews` | table |
| `brand_reviews_report_reviewed_idx` | index |
| `public.record_brand_review(uuid, text, text, text, text, text)` | function |

### Security

- `alter table … enable row level security` on **both new tables**.
- Four policies: `brand_validations_select_members`, `brand_reviews_select_members`, each preceded by a `drop policy if exists` on the table **this same migration creates**. That pair is idempotency, not destruction — re-running the migration must not fail on an existing policy.
- `grant select` to `authenticated` on both new tables.
- `revoke insert, update, delete` from `authenticated, anon` on both — writes go only through the function.
- `revoke all` then `grant execute` on `record_brand_review`, so the write path is a single audited entry point.

### What it does **not** touch

**No existing table, column, index, policy, function or row is altered or
removed.** No `drop table`, no `drop column`, no `truncate`, no `insert`,
`update` or `delete` against existing data. The only `insert` is inside the new
function's body, writing to the new `brand_reviews` table.

This is what the additive-only gate in the label workflow checks for, and it
passes on inspection.

### Two design properties worth knowing before accepting it live

- **`assessment` is `not null` on purpose.** `assessBrand` returns null for a provider error, timeout, refusal, spend cap or unparseable reply, and none of those may become a row — a stored null would freeze a transient failure into a permanent "not checked". An absent row therefore means exactly one thing: this brief at this revision has no assessment, and the gate refuses it.
- **The unique key is the idempotency protection.** `(report_id, brief_revision, brand_revision, policy_version)` is unique, so a second validation of an unchanged brief under an unchanged profile and policy is a row that cannot exist. Two concurrent authorised validations race to the same key and one loses at the database, which is the only layer where that race can be settled.

---

## 2. Exclusive preview ownership procedure

The preview database is shared by every worktree and every session. A migration
applied there changes the schema under anyone mid-run.

1. **Owner declares the window.** No other session starts a scan, an eval or an
   e2e run until it closes. SCAN holds its queue for the duration.
2. **Confirm nothing is in flight** before applying: no queued or in-progress
   GitHub run, and no `niche-scan` or `render-cuts` job claimed by a worker.
3. **Apply to preview only.** Production is a separate, later decision — see §4.
4. **Run the acceptance suite in §3 immediately**, while the window is still
   closed, so a failure is attributable.
5. **Close the window** by saying so, and re-run `preview-schema` on any open PR
   that was green before it — their trees were verified against the old schema.

**This is the owner's to run.** SCAN has no authorisation to apply a migration
to preview and has not attempted one.

---

## 3. Live database acceptance criteria

Agreed in advance so they cannot move afterwards.

| # | Criterion |
|---|---|
| 1 | **Migration history** — preview reports the migration applied exactly once; `supabase db push --dry-run` afterwards reports nothing left to push |
| 2 | **No schema drift** — every migration in the tree is present in preview, and preview holds none that the tree does not |
| 3 | **RLS actually denies** — a member of workspace A cannot `select` workspace B's `brand_validations` or `brand_reviews` row. Tested with two real workspaces, not asserted from the policy text |
| 4 | **Direct writes refused** — an `authenticated` role attempting `insert`, `update` or `delete` on either table is rejected |
| 5 | **The function is the only way in** — `record_brand_review` succeeds for an authorised caller and is refused for `anon` |
| 6 | **The unique constraint holds** — a second validation of an unchanged brief under an unchanged profile and policy is rejected by the database, not by application code |
| 7 | **`assessment` not-null holds** — an attempted row with a null assessment is refused |
| 8 | **Revision binding** — a review recorded against one `brief_revision` does not satisfy a different revision; changing the brief invalidates the review rather than inheriting it |
| 9 | **The paid call is not repeated** — rendering the same report twice performs **zero** additional model calls, which is the defect #79 exists to fix |
| 10 | **Two browser checks** — the report renders and prints with a stored verdict, and renders honestly with none |

Criteria 3, 4, 5 and 8 are the security-shaped ones; 9 is the commercial one.

---

## 4. Production release, afterwards

Not part of the preview window, and not automatic.

1. **Preview must be accepted first** — all ten criteria in §3.
2. **Resolve #79's one merge conflict.** It is `docs/DECISIONS.md` and nothing else; every other file auto-merges against current `main`. Verified by `git merge-tree`, which reports exactly that one path. **Note for whoever resolves it:** D168's text concerns the refund guarantee, and the auto-mode classifier has previously refused to edit refund wording in `DECISIONS.md` — this resolution may have to be the owner's.
3. **Fresh CI on the resolved head.** `verify`, `pipeline` and `e2e` green, with none of them skipped or cancelled — the label workflow checks this and so should a human.
4. **The label is the whole procedure.** Vlad adds `migrate-production` to the PR. The workflow verifies it was Vlad who added it, that the PR is from this repo and that the three checks are green on its head; runs the additive-only gate; applies the migrations to production from that exact head SHA; verifies production holds every migration in the tree; then **merges the PR and comments**. On any failure: no merge, a comment saying why, the label removed.
5. **Never the Merge button.** A migration-bearing PR is merged by the label and by nothing else — CLAUDE.md records both halves of what went wrong the last time that was done by hand.
6. **After the merge**, confirm `Production schema check` is green on the new `main` and the Vercel production deployment reaches READY.

**Rollback shape:** the migration is additive, so the code is the reversible
part — revert the PR and production keeps two unused tables and an unused
function, which is inert. Removing them is a separate, later migration and
should not be attempted as an emergency step.

---

## 5. What SCAN has not done

No push, no reopen, no re-run, no label, no dispatch. `cd4cbe1` is untouched.
No migration has been applied anywhere by SCAN, to preview or to production.
