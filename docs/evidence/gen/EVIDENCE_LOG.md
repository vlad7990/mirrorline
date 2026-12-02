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

## Standing limitations

1. **Nothing in this log is live-tested.** Every PASS is a fixture or local
   result.
2. **No capability here is commercially accepted.** Fixture-passed is the
   ceiling of what this evidence supports.
3. **Provider billing semantics are assumed, not verified** — including the
   assumption that a refusal costs nothing. That assumption is coded and
   fixture-tested; it has never been checked against an invoice.
