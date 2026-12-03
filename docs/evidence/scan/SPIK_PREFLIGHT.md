# SPIK Automotive — preflight for the first supervised internal demonstration

Written 3 December 2026. **Nothing here has been executed.** No paid call, no
profile written, no scan started. This is the procedure and its preconditions,
so the owner can authorise a single live run with the inputs in hand.

> ## There was no SPIK procedure before this file
>
> Searched every local and remote ref: no file named for SPIK, and no runbook,
> procedure or delivery document anywhere in the repository. "spik-ai" appears
> only as an unrelated Supabase project name already recorded in
> `OWNER_RUN_EVALUATIONS.md` and `DECISIONS.md`. What existed was the generic
> owner-run **evaluation** procedure, which is a different thing: it measures
> the pipeline against frozen fixtures. This is the **product path**.

---

## 1. The eval harness cannot be used for SPIK, and that is not a detail

`scan-eval.live.test.ts` creates its own workspace per repeat and feeds
`runNicheScan` a **fixture** profile. Every fixture carries `isSynthetic: true`
— including the automotive one, `R04` "Halden Hybrid Works", Coventry, hybrid
drivetrains. Putting a real client's facts behind the synthetic guard would be
the wrong direction: the guard exists to stop invented data reaching a report,
and feeding it real data inverts its meaning.

So `R04` is a **rehearsal** — it can prove the pipeline runs on an automotive
niche. It cannot produce a SPIK report.

## 2. The product path, step by step

```
approved SPIK profile
  → workspace
    → client_profiles row          (Trends screen, Save profile)
      → niche entered              (Trends screen, Run scan)
        → job written, kind 'niche-scan'
          → worker claims it and runs runNicheScan   ← the minutes happen here
            → niche_reports row
              → /app/report/<id>   manual quality + compliance review
                → Print / Save as PDF
```

**The web request does not run the scan.** `runNicheScanAction` writes a job
and returns in milliseconds; a worker does the work (D118 — the first live scan
took six minutes against a 300-second function ceiling, and through the real UI
it died at 237 seconds). This is why worker health is a hard dependency rather
than a nicety.

## 3. The exact inputs the owner must approve

These are the literal form fields in `saveClientProfileAction`, with the limits
the code enforces. Nothing may be invented on SPIK's behalf — non-negotiable 7,
and the grounding checks will discard unsupported references anyway.

| Field | Form name | Limit | Notes |
|---|---|---|---|
| Trading name | `brandName` | 120 chars | Appears on the cover as "Prepared for" |
| Service area | `serviceArea` | 120 chars | "Where they work" |
| Method | `method` | 400 chars | How they work. Drives the fit reasons |
| Avoid list | `avoid` | 10 lines | What their method rules out. Drives `restrictions.avoid` |
| Services | `services` | 8 lines, `Name — price` | **Parsed on an em dash.** The only approved prices; any other money amount in a brief is refused as `unapproved-price` |
| Instagram | `instagram` | handle | Optional |
| TikTok | `tiktok` | handle | Optional |
| YouTube | `youtube` | handle | Optional |
| Niche to research | `niche` | `MAX_NICHE_LENGTH` | Entered separately at scan time. Text to research, **not** an identifier |

The workspace id is never taken from the form — it comes from
`getOwnedWorkspace()`, so a tampered request cannot spend against another
workspace.

## 4. Preconditions, and which are unverified

| # | Precondition | Status |
|---|---|---|
| 1 | SPIK's real profile facts, as above | **Owner input. The binding blocker — nothing in the repo.** |
| 2 | A workspace carrying that `client_profiles` row | Follows from 1 |
| 3 | `ANTHROPIC_API_KEY` present in the target environment | **Verify presence, never print.** An empty key puts the scan in *sample mode*, which costs nothing and proves nothing — a run that finishes suspiciously fast and free is this |
| 4 | A live worker claiming `niche-scan` jobs | **UNVERIFIED.** The MCP account cannot reach the mirrorline Supabase project. Needs the owner to check `worker_heartbeats` or `/api/health/worker` |
| 5 | Spend authorisation | ~$0.50 expected; see below |

## 5. Spend control, as it actually behaves

Verified in code rather than taken from the earlier report:

| Control | Value | Behaviour |
|---|---|---|
| Per-request ceiling for a scan | **`SCAN_MAX_REQUEST_USD = 2`** | Checked **before** the call, from a projection, so it holds on a cold instance with no ledger history |
| Per-request default elsewhere | `MAX_REQUEST_USD = 0.5` | The scan has its own rather than raising the shared one, which would raise it for the co-pilot too |
| Monthly cap per workspace | **`DEFAULT_MONTHLY_CAP_USD = 20`** | `COPILOT_MONTHLY_CAP_USD` overrides; a non-numeric or ≤ 0 value is ignored and the default used |
| Ledger unreadable | — | **Fails closed.** "could not read the month ledger, so the cap cannot be checked" — a database hiccup does not become an uncapped month |

Projection for the two-leg scan is about **$1.13** against the $2 ceiling.
EV-4 measured **~$0.497 actual per scan** across three runs.

**The qualification that matters:** $2 is a *pre-flight admission check on a
projection*, not a mid-flight hard stop on actuals. Actual spend is written to
the ledger afterwards and bounds the **month**. A single run cannot be halted
part-way by this mechanism — it is admitted or refused before it starts. One
SPIK run sits comfortably inside both limits, and the run-level discipline is
the owner's, as it was for EV-4.

## 6. What the review step has to do, and what it cannot rely on yet

The compliance gate **runs** and **fails closed** on this path:

- The deterministic leg — including `fabricated-outcome-scene`, which refuses a
  generated customer result, testimonial or before-and-after whatever the
  disclosure says.
- The model-based brand check, which needs the key from precondition 3. Without
  it the verdict is `brand-check-not-run` and the guarantee is withheld — which
  is correct behaviour, not a failure.

**What is not yet persistent: #79.** It stores the verdict per revision and
binds a human review to it. For a *supervised internal demonstration* that is
not load-bearing — a person is reading the briefs in the room, and nothing is
claiming an auditable record. It **is** load-bearing for commercial delivery.

Expect the report to resolve to the **`guidance`** standing: every run so far
came back `examples=0/0`, so the cover will read "What we recommend for …" and
the formats heading "What we recommend, decoded". That is the honest outcome,
and it means the demonstration exercises the guidance path rather than the
measured one.

## 7. Internal demonstration is not guarantee eligibility

| | Internal demonstration | Commercial guarantee |
|---|---|---|
| Compliance gate runs | yes | yes |
| Verdict persisted per revision | no — manual review in the room | **required (#79)** |
| Refund promise shown | **no** — `guaranteeReleased` defaults false (#60 held) | required (#60) |
| E-02 scored | no | **required** |
| Anything published or posted | no | — |
| Footage rendered | no — so the VIDEO fabricated-outcome activation blocker does not apply | applies |

A supervised demonstration produces **a report we look at together**. It is not
a delivered product and establishes nothing about guarantee eligibility.

## 8. Known wording defect to clear before any customer sees a report

The `measured` standing still prints "What is working". A view count measures
distribution, not success. Correction approved and pending: "What is getting
views in {niche}" / "What is getting views, decoded". It **cannot trigger while
runs return `examples=0/0`**, so it does not block a demonstration — it blocks
delivery.

> **Cleared 3 December 2026 by #96** (`d42d4ce`, merged at `704a728`). The
> heading now follows the evidence standing in both the report and the studio
> panel. §8 is kept as the record of the defect, not as an open item.

---

# 9. Verification, 3 December 2026

Everything in §1–§8 was written from the code. This section records what was
**checked against the live systems** on the day, and by whom. Nothing was
executed: no scan, no profile written, no paid call.

## 9.1 Engineering baseline — verified

| Claim | Method | Result |
|---|---|---|
| `main` = `704a728` | `git rev-parse origin/main` | **Confirmed.** The local `main` worktree was 49 commits stale at `04cbdb3` and was fast-forwarded; every check below is against `704a728` |
| CI green on `704a728` | `gh run list --branch main` | **Confirmed.** `CI` success, `Production schema check` success |
| Vercel production READY | `list_deployments target=production` | **Confirmed.** `dpl_ADV9yjdJ99MbYoXSxpL8aKLfoGcu`, `READY`, commit `704a728`, rollback candidate |
| #79 untriggered | `gh pr list` | **Confirmed open, no labels.** `migrate-production` is absent |
| #56 / #60 holds intact | `gh pr list` | **Confirmed open, no labels** |

## 9.2 Owner-verified worker health — registered at observation time

Reported by the owner from `mirrorline-production` (`uvwedufzjldfahlqtisk`),
which **this session cannot reach** — the MCP account sees a different Supabase
organisation, and the `spik-ai` project visible there is the unrelated one §1
already warns about. This is therefore registered as the owner's observation,
not as an independent check.

| Field | Value |
|---|---|
| Worker | `@mirrorline/worker` |
| Revision | `704a728d193…` — matches the #96 merge |
| Kinds | `["niche-scan"]` |
| Booted | 2026-12-03 18:10:48.066 UTC |
| Last heartbeat | 2026-12-03 18:47:18.179 UTC |
| Heartbeat age | 12.13 s |
| Claim failures | 0 |
| Current / queued / running jobs | NULL / 0 / 0 |

Precondition 4 of §4 is **satisfied as at 18:47 UTC**. It is a perishable fact:
a heartbeat is evidence about a moment, so it is re-checked immediately before
execution and not inherited from this document.

**The owner's own re-check, without database access:**

```
GET https://mirrorline-eosin.vercel.app/api/health/worker?token=<WORKER_HEALTH_TOKEN>
```

`WORKER_HEALTH_TOKEN` is set on production (verified present, never read), so
the route answers rather than 404ing. `200` with `ok: true` is go; `503` with
`state: "absent"` or `"stale"`, or a `queue.starving`, is stop.

## 9.3 Live-provider configuration — verified by presence only

`ANTHROPIC_API_KEY` exists on the Vercel project, `type: sensitive`,
`target: ["production", "preview"]`, `decrypted: false`,
`hiddenProductionEnvCount: 0`. **No value was requested, decrypted or printed.**

**The qualification that matters, and it is new.** The only reader is
`anthropic-client.ts`, called by `runNicheScan` — which runs **in the worker**,
not on Vercel. The key Vercel holds is therefore *not* the key that pays for
the scan. The worker's own environment is the operative one, and it is on
Railway, outside this session's reach.

If the worker is keyless the run does not fail. `scan.ts:327` writes the
**sample** report and returns `isSample: true` — fast, free, and a complete
report on screen. Detectors, in order of reliability:

1. `niche_reports.model` is **NULL** for a sample and the model id for a real run.
2. **No `agent_runs` row** is written for a sample; a real run writes one per leg, and even a *refused* run writes one at $0.
3. Wall-clock: a real two-leg scan is minutes; a sample is instant.

A scan that finishes in seconds and costs nothing is this, and it proves
nothing.

# 10. The confirmed SPIK mapping

Case ML-001. Only owner-confirmed facts appear. Every unconfirmed field is
**left empty**, which the stack represents honestly rather than tolerating:
`saveClientProfileAction` sends `?? null`, `lines()` sends `[]`, `handle()`
sends `null`, and the RPC applies `nullif(btrim(coalesce(…,'')),'')` so a blank
becomes SQL `NULL` — absent, not empty-string.

| Form field | Value to enter | Limit |
|---|---|---|
| `brandName` | `SPIK Automotive` | 120 |
| `serviceArea` | `Hollywood, Florida — serving Miami-Dade, Broward and Palm Beach counties` | 120 |
| `method` | `Automotive electronic control module (ECU) diagnostics and repair.` | 400 |
| `avoid` | *(empty)* | 10 lines |
| `services` | `Automotive electronic control module (ECU) diagnostics and repair` — **no em dash, so no price** | 8 lines |
| `instagram` / `tiktok` / `youtube` | *(empty)* | handles |
| `niche` *(scan time, separate)* | `Automotive ECU diagnostics and repair` | 120 |

**Leaving the unknowns empty makes the compliance gate stricter, not looser** —
this is the answer to "can unknown pricing be represented honestly", and it is
better than honest, it is protective:

- `priceViolations` grounds every money amount against
  `[...offers, ...approvedFacts]`. With no approved price, **any** money amount
  in any brief is refused as `unapproved-price`.
- `credentialViolations` works the same way, so with no certifications on file
  any "certified" or rating claim is refused as `unverifiable-credential`.

That covers, by construction, five of §5's restrictions: pricing, warranties,
turnaround times, savings and certifications. **No field needs a placeholder,
and no form change is required.** The `services` price is deliberately `text`,
not numeric, precisely so "unknown" does not have to be faked.

What empty fields cost: `method` is thin, so the fit reasons and the
script-grounding facts draw on one sentence. The briefs will be correspondingly
general. That is a real limitation to state in the room, not a defect to paper
over.

# 11. Two procedural facts found while verifying, both load-bearing

Neither is in §1–§8, and both change the owner's click path.

## 11.1 The workspace is not selectable

`getOwnedWorkspace()` returns **the oldest workspace the signed-in user owns**
(`.eq('user_id', …).eq('role','owner')`, oldest first). There is no workspace
picker, and the form cannot name one — §3's tamper protection is the same
property seen from the other side. So the SPIK profile lands on whichever
production workspace Vlad has owned longest, and the owner must confirm which
that is **before** saving rather than discovering it afterwards.

## 11.2 Saving a profile overwrites, silently

`client_profiles.workspace_id` is the **primary key** — one row per workspace —
and `save_client_profile` ends `on conflict (workspace_id) do update`. Writing
SPIK's profile therefore **replaces** whatever profile that workspace already
holds, with no warning and no history. If the target workspace carries a
profile worth keeping, its current values must be read off the Trends screen
and recorded first.

This is the one place the demonstration mutates existing production data, and
it is a replacement rather than an addition.

# 12. Spend control, re-verified in code

§5 is confirmed, with the enforcement path now traced end to end.

`checkAgentSpend` (`lib/agents/ledger.ts:120`) is **database-backed** and
deliberately does *not* call `checkSpend`, whose in-process `Map` "is not a cap
across instances" — on a multi-instance deploy that Map would be as many caps
as there are instances. The scan's path is the correct one:

1. Count real prompt tokens (`messages.countTokens`).
2. Project: `projectRequestUsd`, with searches projected at the ceiling.
3. Refuse if projection > `SCAN_MAX_REQUEST_USD = 2`.
4. Read the month from `agent_runs` via `readMonthUsd`; **`null` fails closed**.
5. Refuse if `spent + projected > monthlyCapUsd` (`DEFAULT_MONTHLY_CAP_USD = 20`).
6. Call. Write the actual to `agent_runs`.

**Both checks are admission checks, and the $2 one especially.** It is compared
against a *projection*, before the request, so it decides whether a run starts
and can never halt one in flight. Actual cost is recorded afterwards and bounds
the **month**, not the run. Run-level discipline is the owner's — one scan, not
concurrent, not repeated, exactly as EV-4 was conducted.

Expected: **~$0.50** actual (EV-4 measured $0.497 across three runs) against a
**~$1.13** projection and the **$2** gate.

**Unverifiable from here:** this month's actual `agent_runs` total for the
target production workspace, because the database is out of reach. If the month
is already near $20 the run is refused at step 5 — as information in
`jobs.result`, not as a crash. The owner confirms remaining allowance, or
accepts a refusal as a possible and harmless outcome.
