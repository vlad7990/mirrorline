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
