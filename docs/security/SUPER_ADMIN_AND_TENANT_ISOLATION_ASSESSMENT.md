# Super Admin and tenant isolation — assessment

**Owner:** PLATFORM. **Status:** audit and planning only. Nothing in this document has been
implemented; no migration, auth change, credential, workspace or production operation was
touched to produce it.

**Date:** 3 December 2026. **Tree audited:** `fix/e2e-required-check` at the commit in the
working copy (22 migrations, 24 tables).

**Method:** read every migration, every `/api` route handler, the middleware, the workspace
resolver, the service-role chokepoint, the storage signing path, the worker, the spend ledger
and the three `.db.test.ts` suites. Findings below cite files; nothing is inferred from
documentation alone.

---

## 1. Verdict in one paragraph

**The tenant-isolation half is in much better shape than a greenfield audit would expect, and
the Super Admin half does not exist at all.** Row-level security is enabled on all 24 tables,
the member-read/service-role-write discipline is applied consistently, the forged-ID attack is
closed *structurally* (the functions that mutate take no workspace id to forge), and there is a
1,320-line cross-tenant test suite with A/B/C/D fixtures that already proves most of §5's
customer-isolation criteria. Against that: there is no platform administrator identity, no
admin audit trail, no MFA, no entitlement model, and the `/admin` namespace is currently
unauthenticated. Three specific defects — `/api/engine/*`, the co-pilot's hardcoded workspace,
and the one-workspace-per-user ceiling — need naming separately, and the last of them is what
actually blocks the SPIK workspace.

---

## 2. Verified existing capabilities

Each item below was confirmed by reading the code, not the comments around it.

### 2.1 The tenant model

| Thing | Where | State |
|---|---|---|
| Tenant boundary | `public.workspaces` | Every workspace-scoped table carries `workspace_id` with `on delete cascade` |
| Membership | `memberships(workspace_id, user_id, role)` | `check (role in ('owner','member'))`, `unique (workspace_id, user_id)` |
| Identity | `profiles` | One row per `auth.users`, written by the `on_auth_user_created` trigger, not by the app |
| Last-owner guard | `memberships_keep_an_owner` | Deferred constraint trigger — a statement that demotes one owner and promotes another is legal; leaving zero owners is not |

`20261116230000_profiles_and_memberships.sql`

### 2.2 Row-level security

- **All 24 tables have RLS enabled.** Verified by enumerating `create table` against
  `enable row level security` — the sets match exactly.
- The predicate is `public.is_member_of(workspace_id)` / `is_owner_of(id)`, both
  `security definer`, `stable`, **`set search_path = ''`** with every name fully qualified. That
  last detail defeats search-path shadowing — a caller cannot create their own `memberships`
  in an earlier schema and answer the authorization question for themselves.
- Anonymous is handled by absence rather than by a second rule: `auth.uid()` is null, the
  `exists` fails, the answer is `false`. No separate anon policy to keep in step.
- Three tables reach their workspace through a parent and get their own definer predicate:
  `can_access_goal`, `can_access_objective`, `can_access_social_account`.
- **Reads are broad, writes are narrow.** A member reads everything in their workspace and may
  write only what a person authors (goals, objectives, key results, alert acknowledgement, and
  two schedule columns on `scheduled_posts`). Everything written by a job —
  `metric_snapshots`, `ledger_weekly`, `trends`, `niche_reports`, `agent_runs`, `jobs`,
  `drafts`, `video_assets`, `transcripts`, `renders` — carries
  `revoke insert, update, delete ... from authenticated, anon`.
- **Two tables are deliberate deny-all:** `leads` (RLS on, zero policies — a lead belongs to us,
  not to a workspace) and `worker_heartbeats` (`revoke all ... from anon, authenticated`).
- **`workspaces` has no insert policy.** Creation is only possible through
  `ensure_workspace_for_current_user`, so an authenticated user cannot mint workspaces at will.

`20261116230100_rls_policies.sql`, `20261122160000_niche_scan.sql`,
`20261123020000_jobs.sql`, `20261124190000_drafts.sql`, `20261125183653_video_pipeline.sql`

### 2.3 Forged identifiers are rejected structurally

This is the strongest property in the codebase and it is worth stating precisely, because it
is stronger than a validation check.

**Every mutating definer function takes no workspace id.** `save_onboarding`,
`save_client_profile`, `set_workspace_timezone`, `connect_social_account`,
`disconnect_social_account` all resolve the caller's own owned workspace internally — *there is
no parameter in which to name somebody else's.* A forged tenant id has nowhere to go.

The two functions that do accept a client-supplied identifier — `approve_draft(draft_id)` and
`approve_render(render_id)` — take only the resource id, re-check `is_member_of(target.workspace_id)`
inside the function, and return **one sentence for "no such row" and for "not yours"**, so a
stranger with a guessed UUID learns nothing about whether it existed.

The same discipline holds in the app layer. `getOwnedWorkspace()`
(`lib/workspace/current-workspace.ts`) filters on `user_id` as well as `role`, and its header
explains why that is load-bearing rather than defensive: `memberships_select_own_workspaces`
returns *every* membership row in a shared workspace, including other people's `owner` rows,
so `.eq('role','owner')` alone would have handed back a colleague's ownership.

`app/app/(studio)/report/[reportId]/page.tsx` does the same for the $79 report: an id from
another workspace lands on `notFound()`, deliberately indistinguishable from an id that never
existed.

### 2.4 Storage, signed URLs and PDF/report exports

- Both buckets (`client-footage`, `renders`) are **private**, with **no `storage.objects`
  policy at all** — so no role but the service role can reach an object.
- Paths are tenant-namespaced: `<workspace_id>/<asset_id>/source.<ext>`,
  `<workspace_id>/<render_id>/short.mp4`.
- `lib/video/read-renders.ts` gets the split right: **rows are read with the member's own
  client** (RLS decides), and **URLs are signed with the service client** only for rows the
  member has already been handed. A caller who cannot see the row never reaches the signing
  call. No workspace id is passed into a query as though that were an authorization check.
- `GET /api/export` reads as the user across twelve independently-policed selects and sets
  `cache-control: no-store`.

### 2.5 Background jobs and worker attribution

- `claim_job` is granted to `service_role` only, and explicitly revoked from `public`, `anon`
  **and** `authenticated` (an ungranted function is in practice a granted one, because `public`
  is the default grantee).
- `for update skip locked` closes the double-claim window in the database — which here is a
  billing control, not just a correctness one.
- Lease-based recovery (`lease_until`, 900s) with `max_attempts` as the bound on the reclaim
  loop. No automatic retry policy, deliberately.
- The worker carries `job.workspace_id` through every read, every write and every storage path
  (`services/worker/src/render/handler.ts`, `src/index.ts`). Tenant attribution in the worker
  is correct.

### 2.6 Spend controls

- `agent_runs` is the durable per-workspace ledger that replaced a process-local `Map`.
- `checkAgentSpend` (`lib/agents/ledger.ts`) reads the month, projects the request, and
  **refuses before the call is made**.
- It **fails closed**: `readMonthUsd` returns `null` (not `0`) when it cannot read, and `null`
  is treated as a refusal. A database hiccup cannot reset every tenant's cap to "plenty left".
- Refused runs are recorded at $0, so a working cap does not look like an unused feature.

### 2.7 Session handling

`apps/web/middleware.ts` — uses `getUser()` (token verified) rather than `getSession()`
(cookie believed); **fails closed** on missing credentials for protected paths; carries
`Cache-Control`/`Expires`/`Pragma` onto every response so a `Set-Cookie` page cannot be served
from Vercel's CDN to the next visitor as that person; and copies cookies across redirects so a
rotated token is not discarded. The `next=` destination goes through an allow-list
open-redirect guard (`lib/auth/redirect-rules.ts`).

### 2.8 Tests that already exist

| Suite | Lines | Covers |
|---|---|---|
| `lib/supabase/rls.db.test.ts` | 1,320 | A/B/C/D workspace fixtures. "A cannot read B's goals / membership rows / scheduled posts", "A cannot rename B's workspace", "A cannot add itself to B's workspace", anon reads nothing, anon cannot insert a workspace, service role sees all, column-level grant limits (a member can move a post but not retitle it or change its platform), append-only audit, full deletion cascade incl. auth user |
| `lib/niche-scan/niche-scan.db.test.ts` | 414 | "a workspace reads its own research and nobody else's", "the spend log is written by jobs, not by browsers", no column can hold media |
| `lib/auth/auth-flows.db.test.ts` | 406 | sign-up, sign-in, workspace bootstrap, "a new user sees only their own workspace" |

**These are direct database tests through PostgREST, not browser tests** — which is what §5
asks for, and it already exists for the tables they cover.

---

## 3. Gaps

Ordered by severity. "Risk" describes what is exploitable or wrong *today*.

### G1 — No platform Super Admin identity exists at all · BLOCKING for §1, §3, §4

There is no `platform_admins` table, no admin claim, no `is_platform_admin()`, and no admin
route guard. The role model is exactly two workspace-scoped roles.

**The only way to administer across tenants today is to hold the service-role key**, which is
precisely the mechanism §1 forbids. Requirements §1 (ten administration domains), §3 (six-role
model) and §4 (console) have nothing to build on.

### G2 — `/admin` is an unauthenticated namespace · HIGH

`isProtectedPath` in `lib/auth/redirect-rules.ts` covers only `/app`. `PROTECTED_PREFIX = '/app'`.
`app/admin/funnel/page.tsx` is therefore reachable by anyone who knows the URL.

**Nothing leaks today** — the page is `noindex` and every number on it is a hardcoded constant
labelled "Sample data", with no analytics vendor connected. But the namespace the Super Admin
console is meant to occupy is currently public, and the first real page placed there would be
exposed by default rather than protected by default. This must be closed *before* P3, not with it.

### G3 — No administrative audit trail · HIGH (blocks §5's last criterion)

There is a good per-resource audit (`post_moves`, append-only, with tests proving a member
cannot rewrite or delete a move). There is **no** `admin_audit` table and nothing anywhere
records a cross-tenant read. "Administrative cross-tenant operations are audited" cannot be
satisfied, and the table has to exist *before* the first cross-tenant read is possible, not after.

### G4 — `/api/engine/*` has no authentication and no tenant scoping · HIGH (scoped)

`app/api/engine/jobs/route.ts`, `jobs/[jobId]/route.ts`, `jobs/[jobId]/cuts/[index]/route.ts`,
`status/route.ts`.

- `POST /api/engine/jobs` accepts a 2 GB video upload with no session check.
- `GET /api/engine/jobs/<id>` returns any job by UUID to any caller — no session, no membership
  check, no `workspace_id` anywhere in the handler.
- The cuts route serves rendered video bytes the same way.
- Jobs live on local disk keyed by `randomUUID()`, entirely outside Postgres and therefore
  entirely outside RLS.
- `/api/engine` is outside `PROTECTED_PREFIX`, so middleware refreshes the session but does not
  gate the path.

**Honest mitigation:** `engineAvailability()` returns false on Vercel, so the POST 503s in
preview and production. The GET and cuts routes are *not* gated on availability, but with no
engine there are no job files to read, so there is nothing to disclose on a deployment today.
This is the legacy local-engine path, superseded by the `jobs` → `video_assets` → `renders`
pipeline, which is correctly scoped. **It should be authenticated or deleted, and deleting it is
probably the right answer** — but that is a VIDEO-owned call, not a PLATFORM one.

### G5 — `/api/copilot/studio` attributes all spend to a hardcoded workspace · HIGH

`const DEMO_WORKSPACE = 'demo'`, passed to `respond(...)`. The route documents itself as a stub
justified by "there is no auth yet — `/sign-in` has no backend (D53)", **which is no longer
true**; auth has shipped.

Three consequences:

1. Spend is not attributed to the real tenant — directly contradicts §5's "AI jobs and spending
   are attributed to the correct tenant".
2. The cap is keyed to a constant, so it is one cap shared by everybody: a single tenant can
   exhaust the month for all tenants.
3. It reads the **process-local** `readLedger` Map from `lib/copilot/spend.ts`, not the durable
   `agent_runs` ledger the scan path uses — so on Vercel each function instance keeps its own
   ledger and N instances can each spend up to the cap.

**Not a data leak.** The route's data reads go through `readWeekSchedule()` as the signed-in
user, so RLS still applies. This is an attribution, availability and billing-integrity defect.

### G6 — One workspace per user, and the studio always resolves the oldest · HIGH (blocks SPIK)

Two independent ceilings, and they compound:

- `ensure_workspace_for_current_user` **returns the caller's existing owned workspace** rather
  than creating a second. Correct as a double-submit fix; it also means no existing path lets
  one auth user own two workspaces.
- `getOwnedWorkspace()` takes `order('created_at').limit(1)` — **the oldest owned workspace** —
  and every studio read depends on it. Even if a second workspace were inserted by hand, the
  studio would always resolve to the first.

There is no active-workspace concept, no switcher, and no `workspace_id` in any route path.
This is the structural blocker for the SPIK workspace (§6) *and* for the future Agency Owner
role (§3). See §5 below for the way round it that needs neither.

### G7 — No MFA anywhere · MEDIUM (required by §1)

No enrollment flow, no AAL assertion, no check anywhere in middleware or any guard. Supabase
supports TOTP factors; nothing in the tree uses them. §1 requires mandatory MFA for the
administrator identity.

### G8 — No subscription or entitlement model exists · MEDIUM

Confirmed by grep across all 22 migrations: **zero** billing schema. No `subscriptions`, no
plan, no tier, no seat, no quota. `lib/billing/checkout.ts` exists (Stripe test mode) but
persists no entitlement.

Consequences for the requirements: §1's "subscription and entitlement status" and §2's
"subscription entitlements" have nothing to administer or isolate yet. The spend cap is a
single global `monthlyCapUsd(env)` read from the environment — not per-tenant and not
per-plan — so "spending controls" are currently uniform across all tenants.

### G9 — No membership administration · MEDIUM

`memberships` has a select policy and **no write policies at all**. Default-deny is the right
starting point, but it means:

- There is no invitation flow, no role change, and no revocation path.
- §5's "membership revocation removes access" **cannot be exercised** — there is no way to
  revoke.
- Tenant Admin, scoped Tenant Member, Platform Support Admin and Agency Owner (§3) have no
  representation. The `role` check constraint admits exactly `'owner'` and `'member'`.

One nuance worth keeping: `delete_workspace` requires the caller be the **sole** member
(`20261118100000_delete_workspace_requires_sole_member.sql`), and a test proves an owner cannot
delete a workspace while another member remains. Adding members therefore has a deletion
consequence that any invitation packet must handle.

### G10 — The newest tables have no cross-tenant tests · MEDIUM

`drafts`, `video_assets`, `transcripts` and `renders` appear in **no** `.db.test.ts` file.
Their policies follow the proven pattern and look correct by inspection — but
`approve_draft(draft_id)` and `approve_render(render_id)` are **the two functions that accept a
bare client-supplied resource id**, which is exactly the forged-ID surface, and neither is
tested against an id from another workspace.

### G11 — `revalidatePath` is global · LOW (note, not a packet)

Studio actions call `revalidatePath('/app/trends')` etc. Studio pages are cookie-dependent or
`force-dynamic`, so **no cross-tenant cache key exists today**. But `revalidatePath` is not
tenant-scoped, so if any studio page later becomes cacheable this becomes a shared-cache
surface. Worth a comment in the code, not a work packet.

---

## 4. Security risks, ranked

| # | Risk | Severity | Exploitable today? |
|---|---|---|---|
| 1 | No admin identity → cross-tenant administration requires the service-role key, with no audit and no least privilege | Critical (design) | N/A — the capability is absent, which is why the only workaround is the forbidden one |
| 2 | `/admin/*` unauthenticated | High | Yes, but discloses only hardcoded sample data today |
| 3 | `/api/engine/jobs/<id>` returns any job to any caller | High | Locally yes; not on a deployment (no engine, so no job files) |
| 4 | Co-pilot spend cap shared across all tenants via `DEMO_WORKSPACE` | High | Yes — one tenant can exhaust the month for all |
| 5 | Co-pilot ledger is process-local, so N instances each spend up to the cap | High | Yes |
| 6 | No audit of cross-tenant access | High | N/A until admin access exists — but must land first |
| 7 | No MFA on the account that will hold cross-tenant authority | Medium | Yes, once an admin exists |
| 8 | `approve_draft` / `approve_render` forged-id path untested | Medium | Unknown — policies look correct, nothing proves it |
| 9 | No revocation path, so a membership mistake cannot be undone | Medium | Yes |

Risks explicitly **not** found, having looked for them: service-role key in a client bundle
(blocked by `server-only` plus an import-graph test); tenant id taken from a request body and
trusted; public storage bucket; `getSession()` used for authorization; tenant id in a cache key;
SQL string concatenation; RLS disabled on any table.

---

## 5. SPIK: the smallest safe path

**Constraint:** Maya's existing data must be preserved, and G6 means no existing path lets one
auth user own two workspaces.

**Recommendation — a separate auth user for SPIK.** Sign up a second account (an email alias is
enough), run onboarding; `ensure_workspace_for_current_user` creates a fresh workspace with
that user as owner.

- Zero migrations, zero schema change, zero code change.
- Maya's rows are not read, written or moved — the isolation this document audits is what keeps
  them untouched.
- Exercises the real tenant boundary, which makes it a genuine two-tenant demonstration rather
  than a simulated one.
- Cost: Vlad signs in as two users to see both workspaces. For one demonstration that is cheap.

**Rejected for now — multi-workspace support.** Adding an active-workspace concept means a
migration, replacing `getOwnedWorkspace()`, re-pointing every studio read, and a switcher in
the UI. It is the right eventual answer and it is the same work that unblocks Agency Owner
(§3) — but it is not the minimum path to SPIK, and doing it under demo pressure is how a
tenant boundary acquires a bug.

**Do not** insert a second `memberships` row for Vlad's existing user as a shortcut: the studio
resolves the *oldest* owned workspace, so the result would be an account that owns SPIK and
cannot see it.

---

## 6. Design recommendation: keep platform authority separate from membership

One decision shapes every packet below, and getting it wrong is expensive.

There are two ways to give an admin cross-tenant reach:

- **(a) Widen `is_member_of()`** to return true for platform admins. One edit, and every
  policy inherits it. **Reject this.** `is_member_of` is referenced by roughly 25 policies,
  including write policies and inside `approve_draft`/`approve_render`/`delete_workspace`. One
  line would silently grant an admin the ability to approve another tenant's video, move their
  posts and delete their workspace — invisibly, with no audit, and with no way to read a policy
  and know who it admits.
- **(b) A separate, explicit admin path.** Leave `is_member_of` untouched. Platform authority
  is a distinct predicate (`is_platform_admin()`) used only in purpose-built admin read
  functions and an audited server-side chokepoint.

**Take (b).** It is what §3 means by "distinguish a platform administrator's cross-tenant
administrative authority from ordinary workspace membership", it keeps every existing policy
and every existing test meaning exactly what it means today, and it makes each administrative
capability something that was granted deliberately rather than inherited.

Corollaries: admin privilege is assigned **only** by migration or a service-role-only seed —
never by registration, never from `raw_user_meta_data` (which a user can edit via
`auth.updateUser`), never from a JWT claim the client can influence. Every admin read goes
through one server-side chokepoint so that auditing cannot be forgotten at a call site.

---

## 7. Minimum implementation sequence

Bounded packets, in dependency order. **Each needs Vlad's authorization before it starts** (§6),
and each carrying a migration needs the `migrate-production` label, which only Vlad adds.
PLATFORM owns all of these; SCAN, VIDEO and GEN consume the output of P1 and P2 and must not
build parallel role systems.

> **Decision numbers:** `CLAUDE.md` allocates ranges to SCAN (D170–D189), AI-GENERATION
> (D140–D149) and VIDEO PIPELINE (D150–D159). **PLATFORM has no range.** These packets need a
> block allocated by Vlad before any of them logs a decision — taking the next free number in
> the file is the collision the range system exists to prevent.

| # | Packet | Migration? | Why here |
|---|---|---|---|
| **P0** | **Close `/admin`.** Add the prefix to `isProtectedPath` (or a dedicated admin matcher) so the namespace is authenticated before anything real lands in it. Keep `/admin/funnel` working for signed-in users. | No | G2. Cheapest item on the list and it must precede P3. Code-only, revertible, no exception in non-negotiable 11. |
| **P1** | **`platform_admins` + `is_platform_admin()`.** A table keyed on `profiles.id`, RLS on, **no policy for `authenticated`** (an admin cannot even enumerate admins from a browser); a `security definer`, `set search_path = ''` predicate matching the existing helpers' shape; grants revoked from `public`/`anon`. Seeded by migration only. | **Yes** | G1. Everything else depends on an identity existing. Touches auth → **Vlad merges**. |
| **P2** | **`admin_audit`, append-only.** `actor_id`, `action`, `target_workspace_id`, `target_resource`, `created_at`, `detail jsonb`. Insert via definer function only; **no update, no delete for any role** — the shape `post_moves` already proves and tests. Plus one `adminQuery` server-side chokepoint that writes a row per cross-tenant read. | **Yes** | G3. Must exist **before** the first cross-tenant read, or the first admin session is unauditable. |
| **P3** | **Admin console v1, read-only.** Under `/admin`, behind P0's guard and P1's predicate, every read through P2's chokepoint. Customer directory (workspaces + owner + created), workspace detail, usage and cost from `agent_runs`, job status from `jobs`, worker health from `worker_heartbeats`. **Read-only** — no suspend, no impersonation, no writes. | No | §4's minimum viable console. Read-only first because a read defect leaks and a write defect destroys. |
| **P4** | **MFA for platform admins.** TOTP enrollment, and an AAL2 assertion in the admin guard — not merely enrolled, but *presented this session*. | No | G7, §1. Deliberately after P3 so the console exists to protect; before any admin *write*. |
| **P5** | **Admin write operations.** `workspaces.status` (`active`/`suspended`) + a suspension gate, and the support operations §1 names. Each one audited by P2. | **Yes** | Needs P4 in place first. Touches account state → **Vlad merges**. |
| **P6** | **Fix G5.** Read the workspace from the session in `/api/copilot/studio`; move its ledger onto `agent_runs` via `checkAgentSpend`/`recordRun` so the cap is per-tenant and durable. | No | Independent of P1–P5; can run in parallel. Fixes a live billing-integrity defect and one §5 criterion. |
| **P7** | **Decide `/api/engine/*`** — authenticate it against a workspace, or delete it as superseded by the `jobs` pipeline. **VIDEO's call, flagged here.** | No | G4. |
| **P8** | **Tests** (§8 below). Written alongside each packet, not after all of them. | No | — |
| **Later** | Membership administration (invitations, role change, revocation — and the `delete_workspace` sole-member interaction), the extended role model, Platform Support Admin, and multi-workspace/Agency Owner. | Yes | G9, G6. Each is its own assessment; none is needed for SPIK. |

**Entitlements (G8) are deliberately absent from P0–P8.** There is no subscription model to
administer, and inventing one to satisfy an admin screen would be building the billing system
backwards from its dashboard. The console should show what is true — spend and job status —
and gain a subscription panel when a subscription exists.

---

## 8. Test plan against §5's acceptance criteria

Direct database and API tests, following the existing `.db.test.ts` pattern (PostgREST with
real per-user keys), with Playwright only where a browser is the thing under test.

| §5 criterion | How it is proven | Where | Status |
|---|---|---|---|
| SPIK users can access their own workspace | A/B fixture reads its own rows | `rls.db.test.ts` pattern | **Exists** for covered tables |
| Maya users can access their own workspace | ditto | ditto | **Exists** |
| SPIK cannot access Maya's resources and vice versa | "A cannot read B's goals / membership rows / scheduled posts", "A cannot rename B's workspace" | `rls.db.test.ts:286–366` | **Exists**; **extend to `drafts`, `video_assets`, `transcripts`, `renders`** (G10) |
| Unauthenticated users cannot access protected resources | "anonymous reads nothing", incl. "the anon key is accepted, so an empty result is RLS and not a rejection" | `rls.db.test.ts:368–416` | **Exists**; add `/admin/*` redirect assertions after P0 |
| Forged workspace or resource identifiers are rejected | New: `approve_draft` and `approve_render` called with a foreign id must return the same "could not be found" as a nonexistent id — asserting **indistinguishability**, not just refusal | new, P8 | **Missing** (G10) |
| Ordinary users cannot assign themselves administrator privileges | New: a member's `insert`/`update` on `platform_admins` fails; `is_platform_admin()` is false after `auth.updateUser` writes admin-looking `raw_user_meta_data` | new, P1 | **Missing** |
| Super Admin can access authorized administrative functions across tenants | New: admin reads all workspaces through the chokepoint; a non-admin calling the same function is refused | new, P3 | **Missing** |
| AI jobs and spending are attributed to the correct tenant | New: two tenants run jobs concurrently; each `agent_runs` row carries the right `workspace_id`; one tenant at its cap does not refuse the other | new, P6 | **Missing** — and currently **false** for the co-pilot (G5) |
| Membership revocation removes access | New: revoke, then re-read returns nothing | new, Later | **Blocked** — no revocation exists (G9) |
| Administrative cross-tenant operations are audited | New: every chokepoint call writes exactly one `admin_audit` row; no role can update or delete one (mirrors the proven `post_moves` append-only test) | new, P2 | **Missing** |

Two tests worth adding beyond §5, because both are cheap and both guard a property this audit
relied on:

- **`is_member_of` is not widened.** Assert a platform admin gets `false` from
  `is_member_of()` for a workspace they are not a member of — the regression test for §6's
  decision, and the thing that would otherwise rot silently.
- **Every new table has RLS enabled.** A schema-level test over `pg_class`/`pg_policy`, so the
  "all 24 tables" property in §2.2 stays true without anyone re-auditing by hand.

---

## 9. What this assessment did not cover

Named so the gaps are known rather than assumed closed:

- **The `niche-scan` lead path.** `POST /api/niche-scan` is public by design (a lead magnet) and
  writes to `leads`, which is deny-all to every browser role. Read, found consistent, not
  audited further.
- **AI agent memory.** §2 asks about "AI agent context, memory and tools". There is no
  persistent agent memory store in the tree — agents read `client_profiles` and `trends` scoped
  by `workspace_id` and are handed context per run. There is nothing cross-tenant to isolate
  yet; this needs re-examining the day a shared memory or vector store appears.
- **Postiz / publishing.** Not yet connected; no tokens are stored
  (`rls.db.test.ts` proves "there is no column a token could be stored in").
- **Live production configuration.** No production environment variable, key or dashboard
  setting was read or changed. The Supabase project-level file-size limit remains an open
  "Needs Vlad" item unrelated to authorization.
- **Penetration testing.** This is a code and schema audit. Nothing was executed against a
  running deployment.
