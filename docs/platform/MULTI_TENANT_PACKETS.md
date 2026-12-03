# Multi-tenant SaaS — execution packets

PLATFORM-owned. Written 3 December 2026 as Execution Packet 1 §4.

**Packets 2–5 are preparation only.** Nothing in them is implemented. P0 — the
administrative-namespace correction — is implemented and is the only thing in
this tree that is.

Findings this builds on: `docs/security/SUPER_ADMIN_AND_TENANT_ISOLATION_ASSESSMENT.md`.
That assessment is preserved unchanged; the G-numbers below refer to its §3.

---

## 0. Standing rules for every packet

These are not restated per packet.

- **`is_member_of()` and `is_owner_of()` are not widened.** Ever. They are
  referenced by roughly 25 policies including writes, `approve_draft`,
  `approve_render` and `delete_workspace`. Platform authority is a *separate*
  predicate. Assessment §6 has the full argument; the one-line version is that
  widening them would silently grant an administrator the ability to approve
  another tenant's video and delete their workspace.
- **Administrator privilege is assigned server-side only** — by migration or a
  service-role-only seed. Never by registration, never from
  `raw_user_meta_data` (the user can write that themselves via
  `auth.updateUser`), never from a client-influenced claim, never by email
  matching.
- **No new runtime dependencies.** Every packet below is achievable with what is
  in `pnpm-lock.yaml` today.
- **Every migration-bearing PR is merged by the `migrate-production` label and
  by nothing else**, added by Vlad. Non-negotiable 11. Schema first, then code
  (D104).
- **Decision numbers.** PLATFORM has no allocated range. **D191–D209 is
  proposed and verified free** — checked against `docs/DECISIONS.md` on `main`
  (highest: D190) and against the `docs/` tree of all ten worktrees, where
  D191–D209 appear nowhere. **Formal allocation is Vlad's**; no decision is
  logged under these numbers until he confirms.

### Rollback, in general

Every packet is designed so the rollback is `git revert` of one PR, with one
exception made explicit per packet: **a migration is not reverted by reverting
the PR.** Where a packet adds schema, its rollback section names the additive
property that makes the code revert sufficient on its own.

---

## P0 — Administrative namespace closed · **IMPLEMENTED**

Addresses G2. Code-only, no migration, no schema, no dependency.

| File | Change |
|---|---|
| `apps/web/lib/auth/redirect-rules.ts` | `ADMIN_PREFIX`, `ADMIN_API_PREFIX`, `isAdminPath()` |
| `apps/web/lib/auth/platform-admin.ts` | **new.** `isPlatformAdmin()` → `false`; `requirePlatformAdmin()` → `notFound()` |
| `apps/web/middleware.ts` | refuses `isAdminPath` with 404, **above** the credentials check |
| `apps/web/app/admin/funnel/page.tsx` | `await requirePlatformAdmin()`; `force-dynamic` |
| `apps/web/lib/auth/redirect-rules.test.ts` | 16 new assertions |
| `apps/web/lib/auth/platform-admin.test.ts` | **new.** 5 assertions |
| `e2e/admin-closed.spec.ts` | **new.** 4 browser/HTTP assertions |
| `playwright.config.ts` | note on why the new spec is *not* session-dependent |

**Rollback:** `git revert` the PR. No schema, no data, no configuration. The
only behavioural consequence of reverting is that `/admin/funnel` becomes
publicly reachable again, which is the state the assessment flagged.

`isPlatformAdmin()` is the single seam Packet 2 replaces. Every call site is
already in place and tested.

---

## Packet 2 — Super Admin security foundation

**Depends on:** P0. **Blocks:** Packets 4 and 5's audited reads.
**Addresses:** G1, G3, G7.

### Files owned

| File | Change |
|---|---|
| `supabase/migrations/<ts>_platform_admins.sql` | **new.** `platform_admins`, `is_platform_admin()`, `admin_audit`, `record_admin_action()` |
| `apps/web/lib/auth/platform-admin.ts` | replace the constant with a session + predicate read; add the AAL2 assertion |
| `apps/web/lib/admin/audit.ts` | **new.** `recordAdminAction()` |
| `apps/web/lib/admin/query.ts` | **new.** the single cross-tenant chokepoint |
| `apps/web/lib/auth/platform-admin.test.ts` | extend |
| `apps/web/lib/admin/admin-authz.db.test.ts` | **new.** live-database authorization tests |

**Not touched:** `20261116230100_rls_policies.sql` and every policy in it. No
existing policy changes in this packet — that is the point of §0.

### Schema

```
platform_admins
  user_id      uuid primary key references profiles(id) on delete cascade
  granted_at   timestamptz not null default now()
  granted_by   text not null              -- 'migration' or an admin user id
  note         text

admin_audit            -- append-only
  id                  uuid primary key default gen_random_uuid()
  actor_id            uuid not null references profiles(id)
  action              text not null
  target_workspace_id uuid                -- null for platform-wide actions
  target_resource     text
  detail              jsonb not null default '{}'
  created_at          timestamptz not null default now()
```

- RLS **on** for both. `platform_admins` gets **no policy for `authenticated`**
  — an administrator cannot even enumerate administrators from a browser, and a
  customer cannot discover that the table is populated.
- `admin_audit` gets **no update and no delete grant for any role**, mirroring
  the `post_moves` shape that `rls.db.test.ts` already proves append-only.
- `is_platform_admin()` is `security definer`, `stable`,
  **`set search_path = ''`**, fully qualified — the same shape as
  `is_member_of`, and the `search_path` clause is what stops a caller shadowing
  `platform_admins` with a table of their own.
- Writes go through `record_admin_action()`, granted to `authenticated` and
  guarded by `is_platform_admin()` internally. Direct insert is revoked.
- **Additive only.** No existing table, column, policy, grant or function is
  altered, which is what makes the code-revert rollback sufficient.

### MFA

`requirePlatformAdmin()` asserts **AAL2 presented in this session**, not merely
enrolled — `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` must report
`currentLevel === 'aal2'`. Enrolment without presentation is not authentication,
and the distinction is the whole value of the control.

**MFA is enforced before any cross-tenant read is possible**, which is why it is
in this packet and not a later one. Packet 4's console cannot be reached without
it.

### Acceptance criteria

Live-database tests (`*.db.test.ts`, real PostgREST, per-user keys):

1. A member's `insert` into `platform_admins` fails.
2. A member's `update` of `platform_admins` fails.
3. `is_platform_admin()` is `false` for an ordinary member.
4. `is_platform_admin()` is **still false** after the user writes
   admin-looking values into their own `raw_user_meta_data` via
   `auth.updateUser` — the escalation test, run against the real mechanism.
5. A seeded admin gets `true`.
6. **A seeded admin gets `false` from `is_member_of()`** for a workspace they do
   not belong to. The §0 regression guard, and the one most likely to rot.
7. An admin with AAL1 only is refused by `requirePlatformAdmin()`.
8. `record_admin_action()` called by a non-admin is refused.
9. An `admin_audit` row cannot be updated or deleted by any role, service role
   included.
10. Nothing in this packet changes what a member may read: the existing
    `rls.db.test.ts` suite passes unaltered. **This is the acceptance criterion
    for "no widening".**

### Rollback

Revert the PR. `isPlatformAdmin()` returns to the P0 constant `false` and the
namespace is closed again — so **reverting the code fully restores the security
posture even though the tables remain**. The tables are inert without a caller:
`platform_admins` has no policy and `record_admin_action` is the only writer.
Dropping them is optional cleanup, not part of the rollback.

---

## Packet 3 — Workspace lifecycle and selection

**Depends on:** nothing in Packet 2 (can run in parallel). **Blocks:** Agency
Owner, and the SPIK two-workspace convenience.
**Addresses:** G6, G9.

This is the largest packet and the one that touches other sessions' read paths.
It should not be attempted in the same PR as anything else.

### Files owned

| File | Change |
|---|---|
| `supabase/migrations/<ts>_workspace_selection.sql` | **new.** `create_workspace()`, membership write functions, `workspaces.status` |
| `apps/web/lib/workspace/active-workspace.ts` | **new.** the replacement resolver |
| `apps/web/lib/workspace/current-workspace.ts` | `getOwnedWorkspace()` becomes a thin wrapper, then is removed |
| `apps/web/lib/workspace/list-workspaces.ts` | **new** |
| `apps/web/app/app/(studio)/layout.tsx` | the switcher |
| `apps/web/lib/supabase/rls.db.test.ts` | extend |

### The two mechanisms that have to change together

Changing one without the other produces an account that owns a workspace it
cannot see:

1. `ensure_workspace_for_current_user` returns the existing owned workspace.
   Keep it — it is the correct sign-up behaviour — and add a **separate**
   `create_workspace(p_name …)` for the deliberate second one. Two functions,
   two intents; overloading `ensure_` would make the double-submit fix
   conditional.
2. `getOwnedWorkspace()` resolves `order('created_at').limit(1)`. Replaced by an
   explicit active workspace.

### How the active workspace is resolved, and the rule that makes it safe

A signed cookie or a path segment both work. **Whichever is chosen, the rule is
the same and it is the whole security property:**

> The active workspace id is **never trusted**. It is a *hint*. Every read
> re-derives authority from `memberships` for the current `auth.uid()`, and an
> id the caller is not a member of resolves to `null` — not to an error, and
> never to the hint.

This keeps the existing property that forged ids are rejected *structurally*
rather than by validation. A resolver that returned the hint after checking it
once would move the check to a place a future caller can skip.

**Membership revocation** (G9): `remove_member()` and `change_member_role()`,
both `security definer`, both re-checking `is_owner_of` internally. The existing
`memberships_keep_an_owner` trigger already prevents removing the last owner;
`delete_workspace` requires sole membership, so revocation and deletion interact
and the tests below cover that pair.

### Acceptance criteria

1. A user creates a second workspace and is its owner.
2. Both appear in their listing; **no workspace they are not a member of does.**
3. Selecting a workspace they belong to switches every studio read.
4. Selecting one they do **not** belong to resolves to `null` and the screen
   says so — it does not fall back to their first workspace, which would be a
   silent wrong-tenant render.
5. A forged id in the cookie or path is rejected; so is a well-formed id for a
   workspace that exists and is somebody else's, **indistinguishably**.
6. Revoking a membership removes access: the revoked user's next read returns
   nothing. **§6's revocation criterion, finally exercisable.**
7. The last owner cannot be removed or demoted.
8. SPIK and Maya, as two workspaces on one user, see only their own rows across
   all twelve export tables.
9. The whole existing `rls.db.test.ts` suite passes unaltered.

### Rollback

**The migration is additive** (new functions, one nullable column), so reverting
the PR restores `getOwnedWorkspace()` and the oldest-workspace behaviour while
the new functions sit uncalled. **The caveat that must be stated:** any *second*
workspace created before the revert becomes invisible again, because the old
resolver returns the oldest. That is recoverable (the rows are intact and
re-appear when the packet re-lands) but it is not nothing, so this packet should
not land immediately before a period when nobody is watching.

---

## Packet 4 — Minimum Super Admin console

**Depends on:** Packet 2 (identity, MFA, audit chokepoint). Benefits from
Packet 3 but does not require it. **Read-only.**

### Files owned

| File | Change |
|---|---|
| `apps/web/app/admin/layout.tsx` | **new.** `await requirePlatformAdmin()` once for the segment |
| `apps/web/app/admin/page.tsx` | **new.** customer + workspace directory |
| `apps/web/app/admin/workspaces/[workspaceId]/page.tsx` | **new.** inspection |
| `apps/web/app/admin/audit/page.tsx` | **new.** audit history |
| `apps/web/lib/admin/read-*.ts` | **new.** every read through `lib/admin/query.ts` |
| `apps/web/app/admin/funnel/page.tsx` | keeps its own guard; the sample label stays until it reads real counts |

**No migration.** Every number comes from tables that already exist:
`workspaces`, `memberships`, `profiles`, `agent_runs` (spend), `jobs` (status),
`worker_heartbeats` (health), `niche_reports`.

### Scope boundaries

- **Read-only.** No suspend, no role change, no impersonation, no write of any
  kind. Administrative writes are a later increment with its own authorization.
- **No password access and no silent impersonation, ever.** Not in this packet
  and not in the later one. If support needs to see what a customer sees, that
  is a logged, consented, time-boxed mechanism designed on its own — not a
  side-effect of a console.
- Every read writes an `admin_audit` row **before** returning data, through the
  chokepoint. A read that could not be audited does not happen.

### Acceptance criteria

1. An admin with AAL2 reads the customer directory across tenants.
2. An ordinary member gets 404 on every `/admin` route — the P0 e2e extended.
3. An unauthenticated caller gets 404.
4. An admin with AAL1 gets 404.
5. Every cross-tenant read produced exactly one audit row, naming actor, action
   and target workspace.
6. The console performs **no** write: asserted by counting mutations, the way
   `copilot-studio` already asserts its adapter contains none.
7. Spend figures reconcile with `agent_runs` summed independently.

### Rollback

Revert the PR. Pure addition of routes and reads; nothing else refers to them.

---

## Packet 5 — Tenant spending and operational isolation

**Depends on:** Packet 3 for the active-workspace context. **Addresses:** G5,
G10, G11.
**Can start before Packet 3** using `getOwnedWorkspace()` as the interim
context — and should, because G5 is a live defect.

### Files owned

| File | Change |
|---|---|
| `apps/web/app/api/copilot/studio/route.ts` | resolve the workspace from the session; drop `DEMO_WORKSPACE` |
| `apps/web/app/api/copilot/respond.ts` | take the resolved workspace |
| `apps/web/lib/copilot/spend.ts` | the process-local `Map` stops being the cap |
| `apps/web/app/api/copilot/status/route.ts` | stop reporting a hardcoded workspace list |
| `apps/web/lib/drafts/*.db.test.ts` | **new.** G10 coverage |
| `apps/web/lib/video/video-authz.db.test.ts` | **new.** G10 coverage |

### The defect, precisely

`/api/copilot/studio` passes `DEMO_WORKSPACE = 'demo'` to `respond()`. Its own
header justifies this with "there is no auth yet — `/sign-in` has no backend
(D53)", **which is no longer true.** Three consequences, and the second is the
one that matters commercially:

1. Spend is attributed to a constant, not a tenant.
2. The cap is therefore **one cap shared by everybody** — a single tenant can
   exhaust the month for all tenants.
3. It reads `readLedger` from the process-local `Map`, not `agent_runs`, so on
   Vercel each instance keeps its own ledger and N instances can each spend up
   to the cap.

The fix is to reuse what already works: `checkAgentSpend` and `recordRun` from
`lib/agents/ledger.ts`, which read and write `agent_runs`, refuse before the
call, and **fail closed** when the ledger cannot be read. No new mechanism.

### G10 — the untested authorization surface

`drafts`, `video_assets`, `transcripts` and `renders` appear in **no**
`.db.test.ts`. Their policies follow the proven pattern, but `approve_draft`
and `approve_render` are the two functions that accept a bare client-supplied
resource id — the forged-id surface — and neither is tested against a foreign
one. Tests:

1. A cannot read B's drafts, video assets, transcripts or renders.
2. `approve_draft` with B's draft id, called as A, is refused **with the same
   sentence as a nonexistent id**. Indistinguishability is the assertion, not
   refusal.
3. The same for `approve_render`.
4. A member cannot insert, update or delete any of the four directly.
5. An unlabelled AI scene cannot be written, by any role including the service
   role (`renders_ai_scene_is_labelled`).
6. An approval cannot exist without a passing compliance verdict
   (`renders_approved_passed`).

### Acceptance criteria

1. Two tenants use the co-pilot; each `agent_runs` row carries the correct
   `workspace_id`.
2. One tenant at its cap does **not** refuse the other. The current defect in
   one assertion.
3. A refused run is still recorded, at $0.
4. The cap holds across two server instances — the process-local-Map defect,
   asserted rather than reasoned about.
5. All G10 tests above pass.
6. Storage: a signed URL is only ever minted for a row the caller's own client
   returned. Asserted by attempting to sign a foreign render's path.
7. `revalidatePath` (G11): a comment at each call site recording that studio
   pages must stay dynamic. Low severity, no behaviour change — the note is the
   deliverable.

### Rollback

Revert the PR. No migration. The co-pilot returns to the shared-cap defect,
which is the current state — so the revert is safe but reinstates a known
billing-integrity problem, and that trade should be made knowingly.

---

## Engine endpoints — containment recommendation

Investigated under §2; **not changed**, because Packet 1 authorizes only the
administrative correction and because permanent engine changes are VIDEO's to
make.

### What is actually exposed

`/api/engine/jobs` (POST), `/api/engine/jobs/<id>` (GET),
`/api/engine/jobs/<id>/cuts/<n>` (GET), `/api/engine/status` (GET). None
performs any authentication or workspace check. Jobs live on local disk under
`<repo>/.data/engine-jobs`, keyed by `randomUUID()`, entirely outside Postgres
and therefore outside RLS.

**On a deployment they disclose nothing**, for three independent reasons:

1. `engineAvailability()` requires `services/pipeline` on disk — it is not
   deployed — **and** `uv` on `PATH`. Both fail on Vercel, so POST 503s.
2. `REPO_ROOT` is found by walking up for `pnpm-workspace.yaml`; the jobs
   directory does not exist and is not writable.
3. With no job files, `readJob` returns `null` → 404, and `stat` throws → 404.

Path traversal is **already handled** and was checked specifically: `isJobId()`
validates the id, `cutPath()` builds the path from a validated integer, and the
absolute `file` recorded in the summary is deliberately never served — the route
header says so and the code matches.

So the real exposure is **a local checkout on which a developer has run the
engine**, reachable by anyone who can reach that `localhost` and guess a
UUIDv4. That is a low-severity local issue, not a production one.

### Recommendation, in preference order

1. **Delete the local engine path.** `lib/engine/*`, `app/api/engine/*`,
   `components/upload/engine-live.tsx`, `e2e/engine.spec.ts`. It is superseded
   by the V5 pipeline (`video_assets` → `jobs` → `renders`), which is correctly
   tenant-scoped, uses private buckets and signs URLs server-side. Deleting
   removes the surface rather than guarding it, and an unauthenticated route
   that nobody needs is better gone than fixed. **VIDEO's call** — they need to
   confirm no local workflow depends on it.
2. **If it is kept: require a session on all four routes.** Three lines each
   (`createSupabaseServerClient().auth.getUser()`, 401 on null). **This is
   behaviour-neutral for supported functionality** — the only consumer is
   `lib/engine/use-engine-job.ts`, used by `/app/upload`, which is already
   behind a session. No supported flow notices.
3. **Additionally, gate the two GET routes on `engineAvailability()`**, matching
   what POST already does. Cheap, and makes the deployment behaviour explicit
   rather than incidental on "there happen to be no files".

**Not recommended:** adding `/api/engine` to the admin 404 list. It would break
the local upload screen, which is supported functionality on a checkout.

---

## The shared workspace contract (§5)

PLATFORM owns authentication, workspace creation, membership, active-workspace
context and authorization. SCAN, VIDEO and GEN consume it. **They must not build
competing workspace infrastructure.**

### What PLATFORM provides

| Surface | Contract | Available |
|---|---|---|
| `getOwnedWorkspace()` | `{ id, name, niche, timezone } \| null`. `null` is an ordinary answer — a session with no workspace — not an error | **now** |
| `getActiveWorkspace()` | Same shape. Resolves the active workspace, re-deriving authority from `memberships` every time | Packet 3 |
| `listWorkspaces()` | Only workspaces the caller is a member of | Packet 3 |
| `is_member_of(workspace_id)` | The authorization predicate for every workspace-scoped policy | **now** |
| `isPlatformAdmin()` / `requirePlatformAdmin()` | Platform authority, separate from membership | seam **now**, real in Packet 2 |
| `checkAgentSpend` / `recordRun` | Per-workspace cap and ledger, fails closed | **now** |

### Rules consumers must follow

1. **Never take a workspace id from a request.** Resolve it from the session
   through a PLATFORM helper. This is why every mutating definer function takes
   no workspace id, and it is the property that closes the forged-id attack
   structurally rather than by validation.
2. **Read rows with the user's client** (`createSupabaseServerClient`), so RLS
   decides. Use the service client only for acts that are genuinely privileged —
   signing a URL, writing a job result — and only for rows the user's own client
   already returned. `lib/video/read-renders.ts` is the reference
   implementation.
3. **Never add a `workspace_id` filter and call it authorization.** It is part
   of the question, not the answer. `current-workspace.ts` documents the one
   case where the filter is load-bearing and why that is different.
4. **New tables carry `workspace_id` with `on delete cascade`, RLS on, a member
   `select` policy, and `revoke insert, update, delete from authenticated,
   anon`** unless a person is genuinely the author of the row.
5. **Replacing `getOwnedWorkspace()` with `getActiveWorkspace()` is a PLATFORM
   change**, done once in Packet 3. Do not pre-empt it with a local resolver —
   two answers to "which workspace" is how a user edits one and looks at
   another.

### What SCAN owns, unchanged

Business-profile usability, customer-facing onboarding content, expandable
sections and the research experience. The scan's workspace resolution already
follows rule 1 (`runNicheScanAction` calls `getOwnedWorkspace()`; the niche is
text to research, never an identifier) and needs no change for any packet here
until Packet 3, which is a one-line swap at that call site.

---

## Dependency order

```
P0  (done)
 │
 ├── Packet 2 ── Packet 4
 │
 ├── Packet 3 ──┬── Packet 5 (full)
 │              └── Agency Owner / Platform Support Admin (later)
 │
 └── Packet 5 (interim G5 + G10 fix, no dependency)
```

Recommended sequence: **Packet 5's interim fix first** (it is a live
billing-integrity defect and depends on nothing), then Packet 2, then Packet 4,
then Packet 3 — unless the two-workspace convenience for SPIK is wanted sooner,
in which case Packet 3 moves ahead of Packet 4.

Entitlements (G8) appear in no packet. There is no subscription model to
administer, and inventing one to fill a console panel would be building billing
backwards from its dashboard. The console shows what is true — spend, jobs,
worker health — and gains a subscription panel when a subscription exists.
