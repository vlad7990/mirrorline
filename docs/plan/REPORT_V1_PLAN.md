# Report v1 — P0 reconciliation

**Working record, not an architecture document.** Written 30 November 2026
against `docs/plan/execution/SCAN_IMPLEMENTATION.md` §P0. Status values are
**true / partial / missing / deferred**, each with the path that proves it.

**Read the branch note first.** The code described here is the head of
`feat/scan-two-legs` at **`6577237`**, which is PR #42 — 12 commits ahead of
`main`. This file is committed on `docs/ml-master-v1.2`, cut from `main` at
`e24580d`. Every row marked **#42** exists only on that branch until #42
merges. Rows without the marker are on `main` today.

---

## 1. Established facts

| Fact | Observed |
|---|---|
| Branch / SHA | `feat/scan-two-legs` @ `6577237`, tree clean |
| `main` | `e24580d` |
| PR #42 | **OPEN**, `mergeStateStatus: CLEAN`, base `main`. **Not merged.** |
| #42 eval 3/3 | **NOT RUN.** No eval artefact exists in the repo; `pnpm eval:scan` is long-running and Vlad runs it in his own terminal (§7 of the directive). Exact command in §6 below. |
| Other open PRs | #44 (VIDEO slice 1), #46 (VIDEO slice 2 plan), #47 (GEN dev screen), #48 (this baseline install) |
| Worktrees | `mirrorline` (SCAN), `mirrorline-gen` (GEN), `mirrorline-video` (VIDEO) — none dirty |
| SCAN test baseline | **317 passed / 0 failed / 0 skipped**, 16 files, 354 ms — `pnpm vitest run apps/web/lib/niche-scan apps/web/lib/scripts apps/web/lib/jobs apps/web/lib/drafts apps/web/lib/originality` |
| Production scan build | **Not available to me.** I hold no production evidence: no deploy SHA, no run log, no duration, no cost. Vercel production is `mirrorline-eosin.vercel.app` per `CLAUDE.md`; reading its logs is Vlad's. Recorded as unknown, not as zero. |
| Production run evidence | **None in repo.** The last production scan narrative is D127 (292 s, 22 searches, ~$0.79) and master §4 marks it historical, not current. |

### Budget contract, reconciled against master §4

Master §4 reports "#42's two-stage rebuild with 32-search ceiling and 1,200 s
lease; verify current values". **Verified — both match.**

| Constant | Value | Where |
|---|---|---|
| `RESEARCH_MAX_SEARCHES` | 12 (soft; what the model is told) | `apps/web/lib/niche-scan/research.ts:101` |
| `RESEARCH_SEARCH_CEILING` | **32** (hard cut-off) | `research.ts:131` |
| `RESEARCH_TIME_BUDGET_MS` | 6 min | `research.ts:150` |
| `RESEARCH_REQUEST_TIMEOUT_MS` | 5 min | `research.ts:153` |
| `RESEARCH_STALL_MS` | 90 s | `research.ts:172` |
| `RESEARCH_MIN_RETRY_MS` | 120 s | `research.ts:194` |
| `WRITE_TIME_BUDGET_MS` × `WRITE_MAX_ATTEMPTS` | 75 s × 2 | `write-leg.ts:70,80` |
| `SCAN_TIME_BUDGET_MS` | 510 s (6 min + 150 s) | `scan.ts:112` |
| `SCAN_MAX_REQUEST_USD` | $2 | `scan.ts:134` |
| `JOB_LEASE_SECONDS` | **1200** | `apps/web/lib/jobs/types.ts:53` |

The soft/hard split (12 told, 32 enforced) is not in master §4 and is the
correct reading of it: the ceiling is the bound, 12 is the instruction.

---

## 2. Section 7 — existing implementation, preserved and reused

Nothing in this table gets rebuilt.

| Item | Status | Where |
|---|---|---|
| `runNicheScan` and the scan path | **true** | `apps/web/lib/niche-scan/scan.ts:308` |
| Two legs: research then writing | **true (#42)** | `research.ts`, `write-leg.ts`, `stream-leg.ts` |
| Search ceiling and time budgets in code | **true** | table above; `scan.ts:414` enforces the research deadline |
| Lease math asserted in tests | **true** | `apps/web/lib/jobs/budget.test.ts` — asserts everything one job may spend fits the lease with margin |
| Named rejection rules | **true** | `report.ts:520` — `not-an-object`, `placeholder-text`, `nothing-substantive`; 7 placeholder patterns at `report.ts:477`, matched against whole fields |
| Per-run count logging | **true** | `ReportCounts` at `report.ts:504` — formats, hooks, topics, lengths, postingPatterns, examplesOffered/Kept/Dropped, sources, placeholderFields. Documented safe to log. |
| Stall detection and retry | **true (#42)** | `stream-leg.ts` watchdog, `research.ts` retry loop, `ResearchOutcome.attempts` |
| Partial-JSON recovery on truncation | **true (#42)** | `partial-json.ts` + `partial-json.test.ts` |
| Sources derived from notes, not model output | **true (#42)** | `sources.ts`, `sources.test.ts` (11 cases) |
| Fact check, profile-grounded | **true (#42)** | `apps/web/lib/scripts/fact-check.ts` — the file does not exist on `main`; it arrived with #42 — `factIsGrounded`, `MIN_COVERAGE` 0.8, `MIN_FACT_TERM_COVERAGE` 0.75, singular/plural normalisation (D138) |
| Originality Gate (D126) | **true** | `apps/web/lib/originality/`; verdict carried on `VideoIdea.originality`, where `null` means *not checked* and renders as that |
| `drafts` table + refusal check constraint | **true** | `supabase/migrations/20261124190000_drafts.sql`, D129 |
| Bounded rewrite attempts | **true** | `WRITE_MAX_ATTEMPTS` = 2; D126 corpus rules |
| Client profile: brand name, avoid-list, services, timezone | **true** | `supabase/migrations/20261123140000_client_profile.sql`, `20261124213000_client_brand_name.sql`, `20261119060000_workspace_timezone.sql`; D123, D131 |
| Dates in workspace timezone | **true** | `apps/web/lib/workspace/timezone.ts` |
| Counts derived from data (D131) | **true** | `evidenceCaveatFor` at `report.ts:576` derives rather than stores, deliberately |
| `claim_job` with lease, heartbeats, SIGTERM release | **true** | `supabase/migrations/20261123020000_jobs.sql`, `20261123021000_jobs_one_pending.sql`, `20261124180000_worker_heartbeats.sql`; `services/worker/src/{heartbeat,draining}.ts` |
| Redeploy requeues rather than strands | **true (#42)** | D135 |
| `agent_runs` spend ledger | **true** | `agent_runs` table; `agent`/`model` free text, `usd` numeric |
| Studio report screen | **partial** | `apps/web/components/trends/niche-report-panel.tsx` — has `ReportCover`, `ListCard`, `FormatCard`, `SourceList`, `ExampleRow`, `GuidanceTag`; plus `first-videos.tsx`, `draft-decisions.tsx`. Five of the eleven reference components are absent — §3. |
| PDF / print path | **partial** | `apps/web/components/studio/print-button.tsx` — `window.print()`, labelled "Print or save as PDF", `data-print-hide`. **Deliberately no PDF library** (D120): a second layout engine would drift from the screen. Consequence in §3. |
| Existing sample report route | **true** | `apps/web/app/(marketing)/niche-scan/sample/page.tsx`, labelled via `SampleDataLabel` |
| Public path stores a lead, runs no scan, sends no email | **true** | `apps/web/app/api/niche-scan/route.ts` — "stores the request and tells n8n, and that is all it does"; `notifyN8n` fires only when `N8N_WEBHOOK_URL` is set and nothing in the repo sets it |
| `leads` adapter per environment | **partial — needs Vlad** | `apps/web/lib/leads/scan-store.ts` picks Supabase when **both** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` exist, else a git-ignored `.data/niche-scans.json`, and returns `via` so the route logs which took it. The `leads` table exists. **I cannot see production env vars** — §6 asks for yes/no only, never values. |
| Eval harness | **true (#42)** | `pnpm eval:scan`, `pnpm eval:scan:dog` (`SCAN_EVAL_CASE=dog-trainers SCAN_EVAL_REPEATS=3`), `scan-eval.live.test.ts`. **Not on `main`** — `main`'s `package.json` carries no `eval:*` script and the test file is absent, so **D134's gate cannot be run from `main` until #42 merges.** #42 carries both the scan rebuild and the harness meant to validate it |

**No report reference directory existed.** Master §8.3 asks for the sample's
path on record: it is `docs/plan/MirrorLine Niche Scan — Sample Report.html`,
and the original was not moved.

---

## 3. Section 9 — Report v1, component by component

Against master §8.3 and the sample, in sample order. The existing data
contract is `NicheReportFindings` (`report.ts:193`): `topFormats`, `topHooks`,
`topics`, `lengths`, `postingPatterns`, `examples`, `sourcesUsed`,
`evidenceCaveat`, `firstVideos`.

| Component | Status | Detail |
|---|---|---|
| ReportCover | **partial** | Exists (`niche-report-panel.tsx:104`) with the ink cover. Needs niche, service area, scan date in workspace timezone and executive summary. **The sample's 0–100 opportunity score and SVG ring are not to be built** — master forbids them; the gap is the qualitative summary that replaces it. |
| ScanMetrics | **missing** | No metric-card strip. Only real counts with definitions and an observation window; the sample's 847 / 42 / 186K / 5.2× are fixture figures and two of them (top-quartile views, posting multiple) master forbids outright. `ReportCounts` already holds honest numbers to draw from. |
| KeyFindings | **partial** | `ListCard` + `GuidanceTag` render claims with a `posts` / `guidance` / `unstated` basis. Needs the three-finding treatment and the real count. The sample's 68% / 41 sec / 3-of-5 are fabricated percentages — not to be reproduced. |
| WinnerList | **partial** | `ExampleRow` + `rankExamples` (`report.ts:765`) exist, and `rankExamples` already segregates unmeasured examples rather than zero-filling. Needs retitling to **"Relevant examples"**, unranked unless verified ranking data exists, and **no padding to five**. |
| FormatCards | **partial** | `FormatCard` (`:266`) renders name, whyItWorks, beats, fit 0–10 with `fitReason`. **Missing:** hook formula as a field, timestamped beats, length range on the card, difficulty, per-format evidence reference, and the filters. `LengthFinding` (`report.ts:153`) already models length as a **range** with a basis, which is the honest version of the sample's "41 sec". **"Highest reach" filter is omitted until measured.** |
| GuaranteeBlock | **missing** | No guarantee constant anywhere in `apps/web`. §4 below. |
| GapAnalysis | **deferred** | Correct: omitted in v1. Needs authorized client history and a verified benchmark, and must never render empty or fabricated bars. The sample's paired bars stay sample-only. |
| FirstTen | **partial** | `first-videos.tsx` + `VideoIdea` + `writeFirstVideos`. Ten is already a target rather than a quota. **The brief contract is the real gap** — §4. |
| Plan30 | **missing** | No four-week tabbed plan on the report. `apps/web/lib/workspace/week-schedule.ts` and `read-week-schedule.ts` exist and are the reuse candidate. No posting or metric promises. |
| ComplianceNote | **missing** | No authenticity / rights / original-speech / 0–20% block on the report. Must render from constants, and agent credits only for roles actually executed — the sample credits four agents including Performance Analyst, which does not run on a report. |
| OfferLadder | **missing** | $79 → **$750 total Pilot** ($79 credited once, **$671** remaining when eligible) → $1,500–2,500/month subject to agreed scope. The sample's own ladder is wrong — §5. |

### Cross-cutting

| Item | Status | Detail |
|---|---|---|
| One validated snapshot feeding Studio **and** PDF | **missing** | Today the panel renders from persisted columns, and the print path re-renders the same React tree — self-consistent by construction (D120), but not a single typed validated snapshot object. |
| `ReportSnapshot` (run ID, profile/brief versions, evidence refs, guarantee outcome, PDF checksum + storage ref, timestamps, delivery state) | **missing — needs a migration** | No table. Report persistence is `niche_reports` + `trends` rows. A snapshot table and a private bucket are **protected operations**. Master §8.2 supplies the interim: preserve the exact delivered file and delivery record securely and **do not claim automated history exists**. |
| PDF with a checksum and storage reference | **blocked by design; interim available** | `window.print()` produces no server-side file, so there is nothing to hash in-app. A server renderer is a new permanent dependency (protected). **Interim:** the operator saves the print-to-PDF, and that file is hashed and recorded out of git. This satisfies master §8.2's manual-delivery clause and claims nothing it has not done. |
| Report history (date, niche, status, open, download) | **missing** | Depends on the snapshot table. |
| Immutable after delivery; a later scan never changes a delivered report | **missing** | Same dependency. A new scan writes new rows and nothing pins a delivered version. **This is the RD-08 / SC-11 gate, and it cannot pass without the migration.** |
| Escape all untrusted text | **true** | React escapes by default; `isStorableSourceUrl` (`report.ts:229`) additionally refuses non-http(s) and media-extension URLs, so a link we never fetch cannot smuggle a payload |
| Missing metrics stay absent, not zero | **true** | `TrendExample.views`, `viewsPerFollower`, `lengthSeconds`, `accountSizeBucket` and `postedAt` are all nullable; `rankExamples` segregates the unmeasured |
| Headings and counts from real data (D131) | **true** | D131 |
| Report typography (DM Serif Display / Archivo / JetBrains Mono, bundled) | **missing** | Pre-approved by D139 §2. **The sample loads them from `fonts.googleapis.com` (lines 9–11) — the live build must bundle locally with licence notices and make no runtime request.** |

---

## 4. Section 10 — guarantee, briefs, qualification

| Item | Status | Detail |
|---|---|---|
| Approved guarantee as one shared constant | **missing** | `grep` for `guarantee` across `apps/web/{lib,app,components}` returns only incidental copilot copy and site-map hits. Nothing renders the sentence. |
| Pre-send gate counting **distinct** qualifying formats | **missing** | No `guarantee_passed`, `qualifyingFormatCount` or `qualifyingBriefIds` anywhere in the repo. |
| Three hooks of one format count once | **missing** | Not modelled. `VideoIdea.formatName` is the field that makes it checkable, and **`saysTheSameAs` (`video-idea.ts:159`) is the reuse candidate** for near-duplicate detection. |
| Fail closed below three after bounded correction | **missing** | The scan can succeed today with fewer than three kept ideas — `firstVideos` is documented as legitimately empty when the script agent refused every draft. That is honest for a free result and **must fail the paid guarantee**. |
| Manual pre-sale qualification record | **missing** | No operator record of qualified / clarification needed / declined. Master §9.1 and §10.1: no new agent, no new service — an operator record using existing records. |
| Refund intent, state and audit only | **missing** | No state. No refund, charge or payment API call is authorized. |
| Prevent double refund intent and double use of the $79 credit | **missing** | Must be enforced in the data model, so it lands with the snapshot migration. |
| Human review before delivery, with reviewer and time | **missing** | `drafts` has an approval path (D129 check constraint) that is the pattern to follow; report-level operator approval does not exist. |

### Brief contract (master §7.1) against `VideoIdea`

`VideoIdea` (`apps/web/lib/scripts/video-idea.ts:54`) is the existing draft
schema. Eleven required components, mapped:

| Required | Status | Field |
|---|---|---|
| Identity | **partial** | `formatName` only. No workspace, report/run ID, brief ID/revision or profile snapshot reference. |
| Objective | **missing** | — |
| Evidence (source, class, relevance, limitations) | **missing** | Sources live on the report, not on the brief. This is the field "evidence-backed" actually depends on. |
| Original hook | **true** | `hook` |
| Four beats (hook → setup → payoff → CTA) | **partial** | `beats: VideoBeat[]`, each `{ label, text }`. The labels are **prose strings** the model is asked for (`first-videos.ts:150`), not a typed intent union — so the order is instructed, not enforced. |
| Shot list | **partial** | `footage: string[]` — plain instructions. No framing or audio guidance, no asset list. |
| Creative direction (length, pacing, captions, tone) | **missing** | — |
| Client facts with fact references | **partial** | `fact: string` — exactly one, required, and the gate checks it. No `factRefs` to approved profile facts. |
| Restrictions (avoid-list, rights, AI disclosure) | **missing** | The avoid-list exists on the profile; it is not carried onto the brief. |
| Validation verdicts | **partial** | `originality: OriginalityVerdict \| null` only. No fact or brand verdict on the idea. |
| Handoff reference | **missing** | VIDEO needs brief ID + version (§12 of the directive). |

---

## 5. Section 11 — fixtures and the sample

| Item | Status |
|---|---|
| Sample visibly labelled and isolated from live rendering | **true** — `niche-scan/sample/page.tsx` uses `SampleDataLabel`; the newly committed HTML is a design fixture that is never executed |
| Labelled synthetic fixture equivalent of the sample, for RD-01 parity | **missing** |
| Frozen 10+2 fixtures (R01–R10, D01–D02) | **missing** — `apps/web/lib/niche-scan/canned.ts` is the existing sample-mode data and the reuse candidate |
| 10+2 runner and scoring | **missing** |

### ⚠ The sample's own copy carries retired offer terms

Reported once, as §11 of the directive requires. **Vlad decides whether to
update the sample for prospects**; the OfferLadder rules in §3 govern the
product regardless.

| In the sample | Why it is retired |
|---|---|
| "$750–1,500" Pilot — in the ladder, the build spec **and** the copy-spec button | Master §2.1: **$750 total**, $671 balance. No range. |
| "Edited, captioned & **posted for you**" | No posting promise; delivery is files until platform approvals |
| "Results report at **day 14**" | No day-14 results promise |
| Retainer: "**Several posts a day** across platforms" | No fixed daily volume |
| "78/100 Niche Opportunity Score" + ring | Unsupported score; master replaces it with a qualitative summary |
| "186K median top-quartile views", "5.2× posting gap" | Master forbids both absent verified inputs |
| KeyFindings "68%", "41 sec", "3 of 5" | Fabricated percentages, and a precision nobody measured |
| WinnerList: five ranked accounts with average views | "Relevant examples", unranked, no padding to five |
| "via **official platform APIs**" and the "3+ times by 2+ accounts" rule | Master §8.3: not evidence of implemented collection |
| Footer: "Master Architecture **v1.1**" | The sample is v1.1-era; v1.2 governs |
| `mailto:hello@mirrorline.app` CTA | Verify the destination; do not assume it is configured |
| Build-spec section + "Copy build spec" button | Internal only — never in client output |
| Google Fonts `<link>` (lines 9–11) | D139 §2: bundle locally, no runtime request |

One smaller note: the sample sets body ink to `#17130f` while master §8.3 and
the dark panels use `#121110`. Both are deliberate — the panels are `#121110`,
the body text is the softer value. Recorded so nobody "fixes" it into a
regression.

---

## 6. Needs Vlad

Nothing below blocks the work in §7.

1. **A new decision-number range for SCAN.** D132–D138 are taken on #42 and
   D139 is spent on the three owner decisions. None left.
2. **D139 itself** — the append to `docs/DECISIONS.md` was refused twice by the
   auto mode permission classifier. The text is in PR #48's description.
3. **Production env vars, yes/no only, never values:** are **both**
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set in Vercel production? If
   either is missing, production leads are going to a git-ignored file on an
   ephemeral filesystem rather than to the `leads` table.
4. **The #42 eval**, to clear the 3/3 gate:
   ```
   pnpm eval:scan:dog     # dog-trainer profile ×3 — the bar for a change to the legs
   pnpm eval:scan         # the full frozen set
   ```
   Run from `~/Developer/mirrorline/mirrorline` against **preview**. About **$5
   a run**; `eval:scan:dog` is three live scans. Needed: **3/3** on the dog
   case. Put the summary in #42 — success rate, and per case the time, the
   searches and the cost (D134).
5. **Production scan evidence** — one real run's build SHA, duration, search
   count, cost and `report accepted:` line. I cannot read production.
6. **Sales-material decision** — the retired offer terms in the sample, §5.

---

## 7. Smallest next PRs, in order

Each is independent of the approvals above.

1. **Guarantee constants and the pre-send gate, pure and tested.** One shared
   constant for the approved sentence; a function counting **distinct**
   qualifying formats from briefs, returning `guarantee_passed`,
   `qualifyingFormatCount`, `qualifyingBriefIds`, failure codes and a policy
   version. Fails closed. No schema change, no UI. Covers SC-05, SC-06, SC-08.
2. **The brief contract.** Extend `VideoIdea` with the missing §7.1 components:
   objective, evidence refs, typed beat intents, creative direction, `factRefs`,
   restrictions, fact and brand verdicts, handoff ID and version. Additive and
   nullable so existing rows survive — the `normaliseFit` precedent.
3. **The 10+2 fixtures, frozen.** R01–R10 and D01–D02 as labelled synthetic
   profiles with permitted evidence, plus the runner and scoring (9/10
   representative minimum, rejected representative cases count as failures,
   separate qualified-only rate, difficult cases must take their predeclared
   path). Fixture mode only; live runs need Vlad's approval and a spend cap.
4. **The five missing report components** — ScanMetrics, GuaranteeBlock,
   Plan30, ComplianceNote, OfferLadder — plus the FormatCards and FirstTen
   gaps, fed by one validated snapshot shared with the print path. The bundled
   report fonts land here. RD-01 to RD-07.
5. **Evidence instrumentation (P3).** The funnel register (Evidence Pack §3.2)
   and labour register (§4) as operator CSV/Markdown templates under
   `docs/evidence/scan/`, with `EVIDENCE_LOG.md` on the §5 template. Reuse job
   records and logs; no new table.
6. **The snapshot migration** — snapshot table, private bucket, delivery record,
   refund-intent state, double-credit prevention. **Protected: Vlad's
   `migrate-production` label and nothing else.** Blocks RD-08 and SC-11.

---

## 8. Master §23 S-IDs

| S-ID | Status | Note |
|---|---|---|
| S-01 research + report first, manual sales | **partial** | The scan works; manual-sales records are missing (§4) |
| S-02 ship honestly, omit unavailable rankings and gaps | **true** | `ClaimBasis`, nullable metrics, `THIN_EVIDENCE_CAVEAT`, GapAnalysis deferred |
| S-03 three distinct formats with three complete briefs | **missing** | §7 items 1 and 2 |
| S-04 teaser drops "three biggest gaps" | **partial** | The public path is lead-only and claims no scan; teaser content is not built |
| S-05 gold across customer surfaces | **true** | Gold is the locked accent and `#C8A24A` matches |
| S-06 Pilot clock on acceptable footage | **deferred** | VIDEO plus the agreement, not SCAN code |
| S-07 personalized Pilot criteria, manual early results | **deferred** | — |
| S-08 single generated preview bonus, behind engine acceptance | **deferred** | GEN owns it; SCAN exposes `enabled=false` only |
| S-09 Virlo / last30days design and evaluation only | **deferred** | Gated on a measured baseline and Vlad's paid-eval approval |
| S-10 retention/export, acquisition cost and hours tracked | **missing** | §7 item 5 |

---

## 9. Conflicts found outside the four documents

Both are commercial, both are live on the public site, and **neither is
SCAN's surface to change unilaterally.** Master wins on product policy in both
cases; what the website says and what gets sold is Vlad's decision.

### 9.1 Indefinite storage

`docs/specs/11_MARKET_RESEARCH.md` **P3** sells "client keeps every file
forever (export anytime)", and `apps/web/components/marketing/pricing-tiers.ts`
cites that spec. Master §1.1 retires the permanent-storage promise: "Replace
with explicit approved retention/export policy; no indefinite promise."

The live marketing copy has not been audited against this. A small follow-up.

### 9.2 ⚠ The offer ladder and the live price list are different products

This one is not a drift. `docs/specs/09_SERVICES.md` §11 is the repo's single
place a price is written down (D38), transcribed into
`apps/web/components/marketing/pricing-tiers.ts`, and it sells **five monthly
plans**. Master §2.1 sells a **four-rung ladder**. They disagree on the
substance, not the wording.

| | Live today (`09 §11`, `pricing-tiers.ts`) | Master §2.1 |
|---|---|---|
| **$79** | **Studio, $79/mo** — a monthly plan, waitlisted (`priceUsd: null`) | A **one-off report**, credited once toward the Pilot |
| **Pilot** | $750, 2 weeks, 12 videos | $750 **total**, with **$671** remaining when the $79 is credited |
| **Retainer** | Growth $1,500/mo · **Scale $3,000/mo** | **$1,500–2,500/month** |
| Others | **Creator $499/mo**, Long-form YouTube **$600/mo** | not in the ladder |
| **The credit** | nowhere | the $79, applied once |

Three specific problems, worst first:

1. **`09 §10` forbids the thing master §2.1 requires.** Line 143: "**Flat
   monthly price.** No credits, no per-minute charges, no setup fee." Line 202
   repeats it: "flat monthly, no credits". Master §2.1 and §10.1 step 6 require
   the $79 to be **credited once** against the $750. A head-on contradiction
   between a stated product principle and the approved offer.
2. **`$3,000/mo` sits outside master's `$1,500–2,500` retainer range.** A
   prospect reading the site and then hearing the ladder gets two different
   top prices.
3. **$79 means two different products.** A waitlisted monthly plan on the
   site, a one-off report in the ladder. Same number, different thing — the
   most likely of the three to be misread on a real sales call.

**Nothing here is blocking SCAN's engineering.** It is flagged because the
first paid report is sold by a person reading one of these two sources, and
D139 §3 authorises up to three such sales. Which source that person quotes
from is a decision for Vlad, not a bug for me to fix in marketing copy.
