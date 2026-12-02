# GEN — evidence log

Required by `docs/plan/execution/GEN_IMPLEMENTATION.md §13`. Every entry is
labelled **fixture**, **local** or **live**. A fake-provider pass is not a live
pass, and an unknown charge is unknown rather than zero.

**No secret value appears here.** `XAI_API_KEY` is reported only as set or not
set. No generated media is committed; where media exists, the path and hash go
here instead.

---

## E-GEN-001 · PR #47 reconciled with `main`, baseline re-established

| | |
|---|---|
| Date | 1 December 2026 |
| Environment | local, `mirrorline-gen` worktree, Node 24, no provider key in the test environment |
| Start SHA | `a25ba69909418a999643057e3d861e952bb24ab8` |
| Merge commit | `eee7380` (`origin/main` merged in; no force push, no rebase) |
| Category | **fixture + local** |
| Status | **PASS** |

**Why it was needed.** #47's checks were green from **25 November 23:20 UTC**
and the branch was **97 commits behind** `main`. Those greens vouched for a
tree that no longer existed, so nothing in #47 could be called validated until
it passed against today's `main`.

**Conflicts.** One: `docs/DECISIONS.md`, an append-at-the-end collision.
`docs/PROGRESS.md` auto-merged. **No code conflicts.** Resolved by keeping both
sides in the file's existing ascending-number order — D141, D142 (GEN) then
D161–D171 (SCAN). No decision was renumbered, reworded or dropped; verified by
`grep -oE '^## D1[2-9][0-9]'` reading `… D140 D141 D142 D161 D163 …`.

**Commands and observed results**, run after the merge:

```
pnpm install --frozen-lockfile   lockfile up to date
pnpm lint                        ✔ No ESLint warnings or errors
pnpm typecheck                   Done — apps/web, packages/ui, packages/mock, services/worker
pnpm test                        108 files, 2060 tests, all passed
pnpm build                       compiled, exit 0
pnpm licence-check               443 packages, all allowed; GSAP scope clean
```

The generation suite alone, at that point: **7 files, 174 tests, all passed**
(220 ms). That is the figure the independent assessment reported, now
**actually verified against the reconciled branch** rather than carried over.

**Limitation.** CI had not re-run at the time of writing; these are local
results. The branch has been pushed so CI can produce its own.

---

## E-GEN-002 · Content class and VT-05 prohibited transitions

| | |
|---|---|
| Date | 1 December 2026 |
| Environment | local, pure functions — no provider, no database, no clock |
| SHA | the commit adding `lib/generation/content-class.ts` |
| Category | **fixture** |
| Status | **PASS** |

**What was built.** `lib/generation/content-class.ts` — the three classes from
master §5, a fail-closed parser, an immutability check, a derived-class lattice
in which `preview_only` is absorbing, and a destination table.

**What it proves.** `content-class.test.ts`: **34 tests, all passed** (88 ms),
covering all six VT-05 routes — relabel, approval, destination, workspace
change, export/delivery, derived assets — plus a test asserting the module
exports no `promote`/`set`/`override`/`force` symbol at all.

**Limitation, stated plainly.** This is enforcement **in the type layer and in
these functions**. There is no database column for content class yet, so the
guarantee currently holds for artifacts flowing through `lib/generation` and
**not** for anything written by another route. The durable half needs the
migration described in E-GEN-004, which is **not applied**. VT-05 should be
read as *fixture-passed, not system-enforced*.

---

## E-GEN-003 · Request contract — content class and authorised maximum spend

| | |
|---|---|
| Date | 1 December 2026 |
| Environment | local |
| Category | **fixture** |
| Status | **PASS** |

`GenerationRequest` gains two **required** fields, with no defaults:

- `contentClass: ContentClass` — master §5's "provider jobs never choose
  content class" is enforced structurally: it is fixed before the request
  exists, and no adapter or provider reply can set it.
- `maxSpendUsd: number` — what the **caller** authorised, distinct from the
  system's per-request ceiling and monthly cap. `decideGenerationSpend` takes
  it as an optional fifth argument and checks it **first**; the narrowest of
  the three limits wins.

`spend.test.ts` gains **10 tests** for it: over-authorisation refused, exactly
the authorised figure allowed, checked before the system ceiling, zero
authorisation refuses everything, `NaN`/`Infinity`/negative refused as "not a
spendable figure", omitting it leaves the four-argument behaviour identical,
and a generous authorisation still cannot defeat the monthly cap.

**Call sites updated:** `app/app/dev/generate/actions.ts` (the only non-test
constructor) now declares `contentClass: 'preview_only'` and
`maxSpendUsd: MAX_GENERATION_REQUEST_USD`, plus five test fixture builders.

**Not done, deliberately:** `idempotencyKey` is **not** added as a field yet.
It cannot be enforced without the durable store in E-GEN-004, and a required
field with no consumer is the "field somebody fills in eighteen months from
now" that `types.ts` already argues against. It lands with its store.

**Gates after this change** — all green, `mirrorline-gen`, 1 December:

```
pnpm lint          ✔ No ESLint warnings or errors
pnpm typecheck     Done — 4 packages
pnpm test          109 files, 2104 tests, all passed
pnpm build         compiled, exit 0
pnpm licence-check 443 packages, all allowed; GSAP scope clean
```

Generation suite alone: **8 files, 218 tests, all passed** — up from 174/7, so
**+44 tests**, all fixture.

---

## E-GEN-004 · Idempotency, atomic reservation, reconciliation, cancellation — BLOCKED, by design

| | |
|---|---|
| Date | 1 December 2026 |
| Category | **not implemented** |
| Status | **BLOCKED — needs a migration that must not be applied to shared preview** |

These four cannot be honestly built as in-memory code, and the directive of
1 December forbids pretending otherwise: *"Do not create a temporary in-memory
implementation and claim it provides production-grade distributed spending or
idempotency protection."*

Why each needs durable, atomic storage:

| Capability | Why memory cannot do it |
|---|---|
| Idempotency | two concurrent requests with one key must collide on a **unique constraint**; a process-local map collides only with itself |
| Budget reservation | the present code reads the month's spend, decides, then submits. Two concurrent runs read the same figure and both pass — a read-check-write race. A reservation must be an atomic insert later readers can see |
| Unknown-outcome reconciliation | the provider's request id must **survive the process** that lost the response, or there is nothing to reconcile against |
| Cancellation | a terminal recorded state is a row, not a variable |

**The honest status of what exists today:** `checkGenerationSpend` is a
**pre-flight check against the cumulative monthly ledger** — better than
in-memory accounting, and not a reservation. It is correct for one request at a
time and racy under concurrency. It is described that way here rather than as
an enforceable cap.

**Blocked on:** the shared-preview migration sequence. VIDEO PR #44 currently
owns the preview ledger (`20261125183653`), SCAN PR #79 is next (D170, D171).
GEN must not introduce a third unmerged migration into the shared preview
database. Design and tests may proceed; application may not.

---

## E-GEN-005 · xAI provider readiness — configured, acceptance UNVERIFIED

| | |
|---|---|
| Date | 1 December 2026 |
| Category | **configuration only — no live call was made** |
| Status | **UNVERIFIED** |

| Question | Answer | How it is known |
|---|---|---|
| Key present? | **Yes — set** in this worktree's `apps/web/.env.local` | variable **names** listed; no value read, printed or copied |
| Runtime path correct? | **Yes** — `apps/web/.env.local` is what Next.js loads for `apps/web`, and `providers/xai.ts` is the only reader of `XAI_API_KEY`, asserted by `server-only.test.ts` |
| Provider acceptance verified? | **No** | no live call has ever been made from this repository |
| Three reality checks run? | **No** | no record exists anywhere in `docs/` |

The only statement on record, `docs/plan/V4_GENERATION_HANDOFF.md:30`, says the
adapter *"has never spoken to xAI"* — written before the key was added, and
nothing since records a successful call.

**Endpoint and models as coded**, unverified against the live API:
`https://api.x.ai/v1`, `grok-imagine-video-1.5-lite` (clip),
`grok-imagine-image-2.0` (image), poll timeout 90 s, interval 3 s. Official xAI
API direct — no reseller, aggregator or MCP route.

**Outstanding commercial and legal questions, recorded not resolved:**
zero-data-retention is **not purchased** (xAI retains inputs *and* outputs for
30 days until it is); the AUP "reselling Output" question is **unanswered by
counsel**, which blocks billing a client for generated output and blocks
nothing earlier. Neither was acted on.

---

## E-GEN-006 · Generated-asset workspace authorization corrected

| | |
|---|---|
| Date | 1 December 2026 |
| Environment | local; **real temp filesystem**, mocked identity |
| Category | **fixture (isolated policy) + integrated route enforcement** |
| Status | **PASS** |

**The defect.** `app/api/generation/asset/[file]/route.ts` authenticated the
caller and then served any asset whose name they knew — a signed-in member of
one workspace could fetch another's. The route's own header documented it.

**The correction.** A directory per workspace, with the id never travelling in
the request: the writer takes it from `GenerationRequest.workspaceId`, the
reader from `getOwnedWorkspace()`. A forged workspace id is **unrepresentable**
rather than refused. Plus `isWorkspaceSegment` (UUID only), 404-never-403,
fail-closed on unresolvable ownership, and `checkDestination('preview_only',
'studio-preview')` enforced at the boundary.

**Vlad's ten required cases, each with a test** —
`app/api/generation/asset/[file]/route.test.ts`, **19 tests, all passed**:

| # | Required | Covered by |
|---|---|---|
| 1 | unauthenticated denied | signed-out caller → **401** |
| 2 | authorised member can read | owner → **200**, `video/mp4` |
| 3 | other workspace cannot | same name, other owner → **404**; owner still 200, proving it is authorisation and not breakage |
| 4 | forged identifier cannot authorise | query param + two headers naming the other workspace → **404** |
| 5 | unknown ownership fails closed | resolver returns null → **404** |
| 6 | invalid names and traversal denied | 5 shapes + a traversal whose target really exists one level up |
| 7 | removed membership prevents access | 200, then 404 after the resolver stops returning a workspace; and moved-workspace case |
| 8 | preview-only lineage not bypassable | legacy root asset unreachable; destination table asserted |
| 9 | flag disabled preserves behaviour | 404 before auth is considered; and flag-on still refuses a foreign asset |
| 10 | server-only credential protection intact | route source asserted not to contain `XAI_API_KEY`; `server-only.test.ts` unchanged and passing |

**Isolated policy vs integrated enforcement — stated, because it matters.**
`content-class.test.ts` (34) and `asset-file.test.ts` (now covering the
namespace) are **policy** tests: they prove predicates. They cannot prove a
route calls them, and the defect was never a wrong predicate. `route.test.ts`
is the **boundary** test. **VT-05 is fixture-passed at the helper and now
enforced at this one route** — it is not proven at any other boundary, because
no other boundary serves these bytes yet.

**Gates after the correction:** lint clean · typecheck 4 packages · **2139
tests across 110 files** · build · licence-check 443 packages. Generation suite
**234**, route suite **19**. All fixture or local; **nothing live**.

**Limitation.** Ownership is proven by *filesystem layout*, not by a row. It is
durable and server-controlled, and it is weaker than RLS over a bucket: anything
with filesystem access bypasses it, and there is still no per-asset provenance
record. The authoritative answer remains VIDEO's storage bucket and its RLS
review. Recorded in D144.

## E-GEN-007 · Checkpoint and ownership handoff

| | |
|---|---|
| Date | 1 December 2026 |
| Evaluated HEAD | **`2a93bb9324e51b08a97f4908f1edaf00cf29c1e9`** |
| Branch | `feat/ai-generation-v4-dev-screen`, clean, pushed, **4 ahead / 0 behind** `main` |
| Category | **fixture + local**; CI results are CI's own |
| Status | **CHECKPOINT** |

**CI on this exact HEAD** — fresh, not the six-day-stale greens this packet
started from: `changes` SUCCESS · `verify` SUCCESS · `pipeline` SUCCESS ·
`preview-schema` **FAILURE** (PR #44's `20261125183653`, not ours) · `e2e`
SKIPPED (needs `preview-schema`).

**PR #47:** OPEN, `MERGEABLE`, `UNSTABLE`, **auto-merge OFF**, not merged.
**Monitors and background operations: none running.**

**Counts preserved:** 2,139 repository-wide across 110 files · 234 in
`lib/generation` · 19 asset-route security tests. **No live test exists.**

**Authorisations standing at this checkpoint**, recorded so the next session
does not re-ask or over-reach:

- GEN reliability packet is prepared **separately from PR #47** — approved.
- Migration order **VIDEO #44 → SCAN #79 → GEN reliability**; D170 and D171
  preserved.
- Preparing GEN migration **source** locally is authorised. **Applying it to
  shared preview or production is not** — not by CI, not by hand.
- Reliability implementation **not begun**, by instruction.

**Security limitations carried forward** (full text in `docs/PROGRESS.md`
under the GEN checkpoint): the writer's workspace is **trusted, not
re-authorised**; ownership is **filesystem layout, not a row**; the
authoritative answer remains VIDEO's bucket and its **RLS review**; legacy
flat assets are deliberately unreachable; **VT-05 is enforced at one boundary
only**; `GENERATION_ENABLED` must stay off in production.

## E-GEN-008 · Writer-side workspace authorisation closed (D145)

| | |
|---|---|
| Date | 1 December 2026 |
| Environment | local — real temp filesystem, scripted provider, no database |
| Category | **fixture + local** |
| Status | **PASS**, with the limits below |

**What was built.** `lib/generation/workspace-authority.ts` — a
`WorkspaceAuthority` carrying a module-private `Symbol`, mintable only by
`authoriseWorkspace` with an injected membership check that fails closed on a
malformed id, a refusal, a throw, a rejection, and any answer that is not
exactly `true`. `lib/generation/owned-authority.ts` wires the one real check
there is: `getOwnedWorkspace()`, which asks as the signed-in user through RLS,
filtered on `user_id` and `role = 'owner'`.

`GenerationRequest.workspaceId: string` is **gone**, replaced by
`workspace: WorkspaceAuthority`. Three boundaries read it through
`workspaceIdOf`, which throws on anything unminted:

1. `generationWorkspaceDirectory` — so bytes land in an authorised directory or
   nowhere. This is the boundary E-GEN-006 left open.
2. `checkGenerationSpend` — so the month charged is the month the caller may
   spend from. A forged workspace would otherwise have been told there was room
   in somebody else's budget.
3. `runGeneration`, at step **zero** — before screening, before the cap, before
   an adapter is chosen. An unauthorised request reaches neither the provider
   nor `agent_runs`.

**What it proves.** `workspace-authority.test.ts`: **35 tests**, covering the
six cases named in the directive — authorised creation, unauthorised
cross-workspace creation, forged identity, missing authorisation, removed
membership, fail-closed — plus two assertions over the source tree: exactly two
non-test files import the minting function (`owned-authority.ts`,
`authority-fixtures.ts`), and **no non-test file imports the fixtures**.

The three writer cases run against a **real `mkdtemp` directory and a real
`mkdir`**, through the adapter's *default* `saveBytes` rather than the injected
seam. That distinction is the evidence: every other adapter test injects the
sink, so the function that actually decides whose directory a client's bytes
land in was the one path nothing covered. With a forged authority the provider
call completes, the bytes come back, and `readdir` on the output directory
returns `[]`.

**Gates, local, on this branch:** `lint` clean · `typecheck` 4 packages ·
`pnpm test` **2,174 tests across 111 files** (from 2,139 across 110) · `build`
· `licence-check` 443 packages, GSAP scope clean. `lib/generation` plus the
asset route: **288 tests** (from 253).

**Limits that survive this entry, stated plainly.**

1. **A proof, not a live subscription.** The membership check happens once. A
   membership revoked between the mint and the write is **not** detected;
   `verifiedAt` makes the window visible and it is bounded by one request.
   There is a test asserting this limit exists rather than prose hoping
   somebody reads it.
2. **`authoriseWorkspace` will mint for any well-formed id if handed a
   predicate that always says yes** — which is exactly what the fixture does.
   The enforceable claim is therefore **not** "nobody can mint": it is that no
   client-supplied value can become an authority, that a cast object throws at
   the boundary, and that the minters are counted by a test. A reviewer should
   read it as that and no more.
3. **Still filesystem layout, not a row.** No per-asset provenance record
   exists; `agent_runs` stores the run, not the file. Anything with filesystem
   access bypasses the scheme. **VIDEO's storage bucket and its RLS review
   remain the authoritative answer** and remain a VIDEO-owned dependency.
4. **No database acceptance.** Nothing here was exercised against Postgres: no
   RLS, no transaction isolation, no concurrency.
5. `GENERATION_ENABLED` must stay off in production.

## E-GEN-009 · Durable reliability packet — fixture-tested, not applied (D146)

| | |
|---|---|
| Date | 1 December 2026 |
| Branch | `feat/gen-durable-reliability`, **no pull request opened** |
| Environment | local — no database, no provider, no clock |
| Category | **fixture + local** |
| Status | **PASS at the fixture level**; database acceptance OUTSTANDING (E-GEN-010) |

**This supersedes E-GEN-004's `BLOCKED, by design`.** That entry recorded
idempotency, atomic reservation, reconciliation and cancellation as deliberately
not begun, because they need a table and the table needs a migration. The
migration is now **written and still not applied** — which is a different state,
and the distinction is the whole of this entry.

**What was built.**

- `supabase/migrations/20261201220000_generation_operations.sql` — one additive
  table, nine check constraints, five indexes, RLS with a member-read policy and
  writes revoked from `authenticated` **and** `anon` by name (D98's rule), and
  two `security definer` functions with `set search_path = ''`, execute revoked
  from `anon` and `authenticated`, and granted to `service_role` alone.
  `reserve_generation` takes a per-workspace `pg_advisory_xact_lock`, counts
  settled spend **plus open reservations**, and inserts the row **before** any
  submission. `advance_generation_operation` validates three forward-only axes
  and releases the reservation only when the bill resolves.
- `lib/generation/operations/` — `state.ts` (the three axes, their transition
  tables, fail-closed parsers), `policy.ts` (the policy version in force),
  `fingerprint.ts` (a SHA-256 over an allow-list of fields, carrying the prompt
  **reference** and never the prompt), `store.ts` (the two RPCs, SQLSTATE to
  typed refusal, and the named intents), `reconcile.ts` (a pure decision per
  found operation, with no `retry` action at all).
- `GenerationRequest` gains `idempotencyKey` and `generationPolicy`, both
  required and both fail-closed at the reservation boundary. `recordMediaRun`
  now returns the inserted `agent_runs` id so `generation_operations.agent_run_id`
  has a real source.

**Gates, local:** `lint` clean · `typecheck` 4 packages · `pnpm test` **2,368
tests across 115 files** (from 2,174 across 111) · `build` · `licence-check`
443 packages, GSAP scope clean · `migration-safety` **21 migrations additive**.

`lib/generation` plus the asset route: **482 tests across 14 files** (from 288
across 10). **194 across 4 files** are this packet.

**What the fixtures establish.** Every scenario in the directive, at the
application level: repeated and overlapping duplicates, a conflicting payload
under one key, distinct keys accumulating exposure until the ceiling refuses,
settled spend counting towards the same ceiling, an unresolved bill **not**
making room, cross-workspace isolation, submission failure, a lost response, a
polling timeout, reconciliation before retry, a restart picking up work by key,
cancellation requested / confirmed / unsupported, unresolved billing, cost
settlement, reservation release, duplicate settlement, and invalid transitions.

Two of them are worth naming because they are properties rather than paths:
`state.test.ts` reads the migration and asserts the SQL transition tables match
the TypeScript ones **edge for edge**; and a test enumerates every status and
billing combination to assert the only reachable reconciliation actions are
`hold`, `none` and `submit` — there is no automatic retry anywhere.

**Two findings from writing the tests**, recorded rather than quietly fixed:

1. Several first-draft tests settled an operation straight from `reserved`, and
   the state machine refused every one. It was right to — `reserved → succeeded`
   is not an edge, because a scene cannot come back from a provider that was
   never asked.
2. A `created` flag on the reservation result was written, tested and
   **removed**. It cannot be answered honestly: a row inserted a millisecond ago
   and one inserted yesterday by a process that died are identical. The question
   a caller actually has is answered by `reconcile(operation).action`.

**Limits.** Nothing here touched a database or a provider. The fake client
shares the transition tables with the code under test, so it cannot catch a
TypeScript/SQL disagreement — the migration-reading test exists for that. See
E-GEN-010 for what remains.

**CI on PR #47's head `b586b0d`** (the Packet A branch after merging `main`),
measured rather than predicted: `changes` SUCCESS 22s · `verify` **SUCCESS
1m29s** · `pipeline` **SUCCESS 1m56s** · `preview-schema` **FAILURE 28s** ·
`e2e` SKIPPED (it `needs` `preview-schema`).

The `preview-schema` failure is **inherited and not ours**, and the log says so
in one line, at the **dry-run** step before anything could be applied:

> `Remote migration versions not found in local migrations directory.`
> `supabase migration repair --status reverted 20261125183653 --remote`

`20261125183653` is VIDEO PR #44's migration, applied to shared preview and
absent from `main` — D170's diagnosis, D172's blast radius. **PR #47 carries no
migration at all**, confirmed by diff: zero files under `supabase/migrations/`.
So every required check that can pass on this branch does, and the one that
cannot is a queue problem upstream of GEN.

Worth recording for the reliability packet specifically: that job dies at the
**dry run**, which means it could not apply our migration today even if the
branch had a pull request open. That is a coincidence of the current breakage
and **not** a safeguard — the moment #44 lands, the dry run passes and the
apply step runs. The gate remains "do not open the pull request".

## E-GEN-010 · Database acceptance — OUTSTANDING, and specified

| | |
|---|---|
| Date | 1 December 2026 |
| Artefact | `lib/generation/operations/generation-operations.db.test.ts` |
| Category | **database** |
| Status | **NOT EXECUTED** |

**Written, and never run.** 35 test blocks across 8 groups — 37 cases with the
one table expanded. It needs a real Supabase project (`pnpm test:rls-db`,
`vitest.db.config.ts`) and the migration applied; the migration is applied
nowhere, and applying it is not authorised. It is **excluded from `pnpm test`**
by `vitest.config.ts`, and that was verified rather than assumed: running the
hermetic runner against its path reports *"No test files found"*, so it cannot
be collected and reported as a pass.

**The four things only it can establish**, each of which a fixture is
structurally unable to:

1. **That `pg_advisory_xact_lock` serialises two real transactions.** The fake
   computes exposure atomically because JavaScript gave it no choice. Five
   simultaneous distinct keys against a ceiling that fits two is the case.
2. **That the unique index rejects a concurrent insert.** The fake looks the key
   up and finds it; two real connections can both look and both miss.
3. **That RLS and the grants hold.** The fixture suite asserts the migration
   *says* `revoke insert, update, delete … from authenticated, anon`. **D98 is
   the precedent for those two answers differing** — every definer function in
   this schema was once written with a revoke that read as "signed-in only" and
   was not.
4. **That `numeric` behaves as the comments assume.** The NaN constraint exists
   because `NaN >= 0` is **true** in Postgres. That is written down and has
   never been executed.

**Acceptance criteria, explicitly.** This capability is database-accepted when,
and only when: the migration is applied to a database GEN has been authorised to
migrate; `pnpm test:rls-db` runs this file green; and the result is recorded
here with the project, the applied migration list and the date. Until all three,
the honest status of durable idempotency, atomic reservation, reconciliation,
cancellation and settlement is **fixture-tested**.

**What it does not cover, and should when the time comes:** behaviour under a
real connection pool, behaviour when the advisory lock is contended by a
long-running transaction, and whether the partial indexes are actually used by
the planner for the exposure read.

## E-GEN-011 · Checkpoint and integration readiness

| | |
|---|---|
| Date | 1 December 2026 |
| Evaluated HEADs | **`b586b0d`** (Packet A) · **`eaa6e39`** (Packet B) |
| Category | **checkpoint**; the CI results quoted are CI's own |
| Status | **CHECKPOINT** |

Written at Vlad's instruction at ~75% context. **No implementation begun, no
migration applied, no pull request opened, no merge performed, no provider call
made.**

**State, verified rather than remembered.** Working tree clean, 0 stashes, both
branches pushed and identical to their remotes, both **0 behind** `origin/main`.
Packet A is 7 ahead with **20 migrations and none of them new**; Packet B is 10
ahead and 3 ahead of A, with **21 — the one new migration is ours**. PR #47 is
`OPEN`, `MERGEABLE`/`UNSTABLE`, auto-merge **off**. Packet B has **no pull
request and 0 workflow runs across three pushes**. No monitors and no background
GEN operations.

**CI on `b586b0d`:** `changes` SUCCESS 22s · `verify` **SUCCESS 1m29s** ·
`pipeline` **SUCCESS 1m56s** · `preview-schema` FAILURE 28s (inherited —
`20261125183653`, VIDEO #44's) · `e2e` SKIPPED. **`e2e` has never run on this
branch**; it has only ever been skipped, which is why stage A of the resumption
sequence asks for an *actual* result rather than a fresh skip.

**Dependencies today:** VIDEO #44 `MERGEABLE`/`CLEAN`; **SCAN #79 has become
`CONFLICTING`/`DIRTY`** — it was mergeable earlier today, and it is SCAN's to
reconcile. Observed, not touched.

### The governance correction, and what it retracts

PLATFORM established independently that **a skipped required GitHub Actions job
can satisfy branch protection**, so D172's reading — a skipped `e2e` necessarily
preventing a merge — is inaccurate. **D170 and D171 stand.** PLATFORM owns the
correction; it is not restated as a GEN decision.

E-GEN-009 already recorded that the `preview-schema` dry-run failure is *not* a
safeguard. This generalises it, and retracts a sentence of this session's own
reporting:

> **"PR #47 is blocked by `preview-schema` regardless" was an inference about
> branch protection, and should not be relied on.**

Neither a failing check, nor a `CONFLICTING` status, nor GitHub's mergeability
field is a migration or merge control. The controls are: the owner's explicit
authorisation, auto-merge being off because nothing armed it, and — for the
migration — **the absence of a pull request on the branch that carries it**.

### Outstanding, carried forward verbatim

1. **The reliability migration has not been applied** — not shared preview, not
   production, not locally.
2. **`generation-operations.db.test.ts` is written and NOT executed.**
3. **Database concurrency and transaction isolation: unverified.**
4. **RLS enforcement: unverified.** The fixture suite asserts what the migration
   *says*; D98 is the precedent for that differing from what Postgres does.
5. **Database privilege restrictions: unverified.**
6. **`store.ts` and `reconcile.ts` have no production generation caller.**
7. **Production generation-path integration: outstanding.**
8. **Provider acceptance: outstanding.** No live xAI call has ever been made.
9. `GENERATION_ENABLED` must stay off in production.

**The reliability components are not operational production spending controls.**
`checkGenerationSpend` is still a pre-flight check against the cumulative
monthly ledger — correct one request at a time, racy under concurrency, blind to
authorised-and-unbilled requests. The reservation mechanism that fixes that is
written, fixture-tested and **inert**.

**Resumption sequence A–E** — in `docs/PROGRESS.md` under this date, with the
owner decisions outstanding: PR #47's merge, GEN shared-preview migration
ownership, and live provider authorisation.

## Standing limitations

1. **Nothing in this log is live-tested.** Every PASS is a fixture or local
   result.
2. **No capability here is commercially accepted.** Fixture-passed is the
   ceiling of what this evidence supports.
3. **Provider billing semantics are assumed, not verified** — including the
   assumption that a refusal costs nothing. That assumption is coded and
   fixture-tested; it has never been checked against an invoice.
