# SCAN evidence log

The register the Evidence Pack §5 asks for. **Every status here is either
something actually observed or `NOT_RUN`.** A skipped test is not a pass, an
unknown cost is not zero, and a fixture result is never written up as a live
one.

Opened 30 November 2026, deliberately before most of it can be filled in — the
same reason `docs/provenance.md` exists empty. A register created at the moment
of the first result is a register written from memory, and the first entry is
the one most likely to be wrong.

## How to use it

**Statuses** (Evidence Pack §1): `NOT_RUN` · `PASS` · `FAIL` · `BLOCKED` ·
`NOT_APPLICABLE`, the last two with a reason.

**Every entry carries** an ID, date and time, environment, build SHA, fixture
or version, the command or method, the observed result with its measured
values, an artifact reference with its hash where one exists, the limitation,
and the reviewer.

**Label the category, never blur it:** `fixture` · `local` · `preview` ·
`production` · `commercial`. A passing fixture does not prove a live scan, a
sale, a refund or production capacity.

**Where artifacts live.** Screenshots and other public artifacts follow the
convention already in the repo: `docs/progress/<id>-<name>.png`, as D119–D127
did. **Anything private — a real client's PDF, a log containing client data, a
payment receipt — stays out of git.** Put it under `.data/evidence/scan/`,
which `.gitignore` already covers, and record its path and SHA-256 here. The
hash is what makes an out-of-tree artifact auditable.

**Reviewer.** Claude Code records engineering evidence; the operator records
customer evidence; Vlad authorises live experiments and commercial terms.

**The runs Vlad makes** — commands, costs and acceptance criteria — are in
[`OWNER_RUN_EVALUATIONS.md`](./OWNER_RUN_EVALUATIONS.md). Results from those
come back into §1 below, labelled `preview`.

---

## 1. Observations

| ID / date | Environment & SHA | Method / input version | Actual result and measured values | Artifact / redacted source | Status / limitations | Reviewer |
|---|---|---|---|---|---|---|
| SCAN-E-001 · 30 Nov 2026 | local · `e24580d` | `shasum -a 256` on the four authoritative documents, against the hashes in `SCAN_IMPLEMENTATION.md` §4.2 | **4 of 4 matched.** Sample Report `557a0eee…d2993`; MASTER_ARCHITECTURE `52d2c564…edeef8`; CONTROLLED_IMPL `f8b68439…05c67f`; EVIDENCE_PACK `769750e0…f9f406` | PR #48 | **PASS.** Verifies the files are the ones the directive names; says nothing about their content being correct | Claude Code |
| SCAN-E-002 · 30 Nov 2026 | fixture · `6577237` (`feat/scan-two-legs`, PR #42) | `pnpm vitest run apps/web/lib/niche-scan apps/web/lib/scripts apps/web/lib/jobs apps/web/lib/drafts apps/web/lib/originality` | **317 passed / 0 failed / 0 skipped**, 16 files, 354 ms | — | **PASS.** Hermetic. Proves no live scan behaviour — D134 exists because this suite cannot catch what the model does | Claude Code |
| SCAN-E-003 · 30 Nov 2026 | local · `6577237` | Read the budget constants and compared them with master §4's reported #42 values | **Both match.** `RESEARCH_SEARCH_CEILING` 32, `JOB_LEASE_SECONDS` 1200. Also: soft budget 12, research window 6 min, `SCAN_TIME_BUDGET_MS` 510 s, `SCAN_MAX_REQUEST_USD` $2, stall 90 s | `docs/plan/REPORT_V1_PLAN.md` §1 | **PASS.** Verified in source, not in a live run | Claude Code |
| SCAN-E-004 · 30 Nov 2026 | fixture · `109d259` (PR #49) | `pnpm vitest run apps/web/lib/guarantee` | **29 passed / 0 failed / 0 skipped.** Covers SC-05, SC-06, SC-08: distinct-format counting, guidance-only refusal, `not-checked` failing closed, refund intent, no mutation of input | PR #49 | **PASS.** Unit evidence for the gate in isolation. **The gate is not wired to a scan yet, so this is not evidence for gate E-02** | Claude Code |
| SCAN-E-005 · 30 Nov 2026 | local · `109d259` | `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm licence-check` | lint clean · typecheck Done (4 packages) · **1443 passed / 0 failed / 0 skipped**, 81 files · build passed · licence-check 443 packages allowed, GSAP scope clean | PR #49 CI | **PASS** | Claude Code |
| SCAN-E-006 · 30 Nov 2026 | production | Attempted to establish the production scan build and any production run evidence | **None obtained.** No deploy SHA, no run log, no duration, no search count, no cost | — | **BLOCKED** — I cannot read production. Needs Vlad. D127's 292 s / 22 searches / ~$0.79 is historical per master §4 and is **not** recorded as current. Cost is unknown, not zero | Claude Code |
| SCAN-E-007 · 30 Nov 2026 | production | Attempted to confirm which `leads` adapter production uses | **Not determined.** `scan-store.ts` selects Supabase only when both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set, else a git-ignored JSON file | — | **BLOCKED** — superseded by SCAN-E-008 below, which answers it | Claude Code |
| SCAN-E-008 · 30 Nov 2026, 21:13 EST | production + preview · Vercel project `mirrorline` | Vercel env listing, **presence only**, `decrypt` not used | **Production has both.** `SUPABASE_URL` present · `SUPABASE_SERVICE_ROLE_KEY` present · `NEXT_PUBLIC_SUPABASE_URL` present · `NEXT_PUBLIC_SUPABASE_ANON_KEY` present · `ANTHROPIC_API_KEY` present (one entry targeting production **and** preview) · `WORKER_HEALTH_TOKEN` present (production only). Preview carries the same four Supabase variables as its own entries. `hiddenProductionEnvCount` 0, so nothing was withheld from the listing | — | **PASS.** Supersedes SCAN-E-007: `scan-store.ts` selects the Supabase adapter in production, so leads are **not** written to a git-ignored file and cannot vanish on redeploy. **Limitation: presence only.** No value was retrieved, so this says nothing about whether a value is *correct* — only that it is set | Claude Code |
| SCAN-E-009 · 30 Nov 2026, 21:13 EST | local + production · read-only | Established which Supabase project EV-1 would write to without decrypting anything: read the subdomain of `SUPABASE_URL` in `apps/web/.env.local`, listed Vercel env entries, fetched the production site's public JS bundles, listed Supabase MCP projects | **`.env.local` targets `qypakxvxnjmsvxmxiynf`**, and `NEXT_PUBLIC_SUPABASE_URL` agrees. Vercel holds **separate** `SUPABASE_URL` entries for production (`DbbyBC22tqt2TMrV`) and preview (`FUT7hxuHMYMNlIbb`). The documented production ref `uvwedufzjldfahlqtisk` is a different string. Production's public bundles contain **no** Supabase subdomain. The Supabase MCP sees five projects in org `bfomdugfdcxxcneocihl`, **neither Mirrorline ref among them** | `OWNER_RUN_EVALUATIONS.md`, EV-1 execution card | **PARTIAL** — closed by SCAN-E-010 below. Proven here: EV-1 will not write to the ref this repo documents as production | Claude Code |
| SCAN-E-010 · 30 Nov 2026 | preview · Supabase dashboard | **Owner's manual verification.** Vlad opened the Supabase dashboard and read the project's identity directly | Organization **Mirrorline (Pro)** · project name **`mirrorline-preview`** · ref **`qypakxvxnjmsvxmxiynf`** · status **Healthy** · endpoint `https://qypakxvxnjmsvxmxiynf.supabase.co` | Owner report, 30 Nov 2026 | **PASS.** Closes the preview-identification blocker opened by SCAN-E-009. The ref `apps/web/.env.local` targets is the preview project, and the endpoint matches the subdomain read from `SUPABASE_URL`. **Limitation: this is an observation reported to me, not one I made** — I cannot see this dashboard, which is precisely why it needed the owner. It fixes identity at this date and does not prevent the variable being repointed later | **Vlad** |
| SCAN-E-011 · 30 Nov 2026 | **live preview** · `6577237` (`feat/scan-two-legs`, PR #42) · Supabase `qypakxvxnjmsvxmxiynf` | **EV-1, owner-executed.** `pnpm eval:scan:dog` — the reviewed dog-trainer profile three times, real Anthropic calls, real web searches, real rows written | **3/3 succeeded (100%) · 569s · $1.74 total.** `#1` 171s/16 searches/$0.571 · `#2` 208s/18/$0.520 · `#3` 190s/27/$0.646. All three: `formats=4`, `videos=3`, `withheld=0`, `status: complete`, `isSample: false`. 61 searches and 9 retained ideas in total, ~$0.58 per scan. Vitest 4/4 passed, 571.85s | PR #42 merge; D134; gate E-01 | **PASS.** Satisfies D134's stated bar for a change to the legs. **This is live preview evidence — not fixture, not production.** Limitations, named rather than smoothed: run 1 took **two** write attempts — the first rejected by our own placeholder guard, the second accepted on the existing research notes, 0 placeholders in accepted output; the three report ids are **run identifiers, not fetchable rows**, since the harness cleans up after itself; and a non-blocking Vite `configLoader` warning was present and deliberately left alone. **Limitation: reported to me, not observed by me** — Vlad ran it in a separate terminal | **Vlad** |
| SCAN-E-012 · 1 Dec 2026 | **live preview** · `554bab3` (`feat/brief-agent-fields`, PR #70) · Supabase `qypakxvxnjmsvxmxiynf` | **EV-4, owner-executed.** `pnpm eval:scan:dog` — the reviewed dog-trainer profile three times, real Anthropic calls, real web searches, real rows written. `.env.local` symlinked first, so not sample mode | **3/3 succeeded (100%) · 706s · $1.49 total.** `#1` 197s/18 searches/$0.538 · `#2` 152s/18/$0.438 · `#3` 357s/23/$0.514. All three: `formats=4`, `videos=3`, `withheld=0`, `briefs: 3/3 complete`, **no `missing:` line**, `remake_producer:ok` and `trend_scout:ok`. **9 of 9 complete filming briefs**, 10 evidence references and 11 profile-fact references retained, 59 searches, ~**$0.497 per scan** — *below* EV-1's $0.58 — and 18.6% of the approved $8 cap. Vitest 4/4 passed, 708.68s | PR #70; `OWNER_RUN_EVALUATIONS.md` EV-4; D134; D162 | **PASS — 7 of 7 fixed criteria.** Criteria 1–5 and 7 from the summary; **criterion 6 closed on the recovered transcript, see SCAN-E-014**, with zero grounding-rejection warnings in a stream proven live. Originality from the transcript: 12 drafted, 9 retained, 3 held back by the output cap, **0 refused for similarity**, max overlap **1%**, mean ~0.22%, limit 30% — **a text-similarity measure, not copyright clearance**. Findings kept: **runs #2 *and* #3** were evidence-thin, `examples=0/0` with the caveat shown (this row first named only #2); run #3 also observed **zero length categories**, omitted with a reason per D164; run #3 **stalled 90s and recovered** on research attempt 2 of 2. The $8 cap was honoured by the owner, **not enforced by the harness**. Establishes nothing about guarantee eligibility either way — both thin cases go to E-02. **Limitation: reported to me, not observed by me** — Vlad ran it in a separate terminal | **Vlad** |
| SCAN-E-014 · 1 Dec 2026, evening | **live preview transcript** · `554bab3` · owner review + local code verification | **The EV-4 output that was missing when SCAN-E-012 was written.** Vlad recovered the complete Terminal transcript — stdout **and stderr**, all three runs, started 18:18:36, 708.68s — and searched it for both grounding-rejection strings. I then verified on the evaluated HEAD that silence in that stream is meaningful | **Zero occurrences of `cited a source we do not hold`; zero of `cited a fact not in the profile`.** Channel proven live rather than assumed: both warning families are two **adjacent, unconditional** `console.warn` loops in `first-videos.ts` sharing one `[first-videos]` prefix, `outcomeLines(...)` then `groundingLines`, with no flag or level between them — and **the first loop's output is in the transcript for all three runs** (`drafted 4 · kept 3 · refused 0 · 1 passed and were held back by the cap`, plus the per-idea `% shared, limit 30%` lines, `video-idea.ts:465-479`). So the grounder ran and dropped nothing | `OWNER_RUN_EVALUATIONS.md` EV-4, criterion 6; PR #70 | **PASS.** Closes criterion 6's observational half and takes EV-4 to 7/7. **Establishes zero logged fabrication attempts in three evaluated runs — not that the model cannot fabricate a reference**; three runs on one niche bounds nothing, which is why the structural half (drop-not-flag, RD-10) remains the actual protection. **Scope limit: the 9 retained ideas, not the 12 drafted** — `screenedKept = screened.kept.slice(0, IDEAS_KEPT)` (`first-videos.ts:543`) caps *before* grounding, so the 3 ideas the cap held back were never grounded and never logged. They never reach a report. **Limitation: the transcript and the searches are the owner's; the channel verification is mine** | **Vlad** + Claude Code |
| SCAN-E-013 · 1 Dec 2026 | local · `679c127` (`feat/brief-agent-fields`, after merging current `main`) | Reconciled PR #70 with `main` and re-ran the hermetic gates, to test whether reconciliation moved the behaviour EV-4 measured | **Merge clean, no conflicts.** `git log` over D134's gated set shows `main` changed **none** of `research.ts`, `write-leg.ts`, `notes.ts`, `scan.ts`, `report.ts`, `first-videos.ts`, `fact-check.ts` since merge-base `757bdfd`; `git diff 554bab3 HEAD` over `apps/web/lib/niche-scan/` and `apps/web/lib/scripts/` is **empty — the evaluated agent code is byte-identical**. Gates on the merged head: lint clean · typecheck Done (4 packages) · **2031 passed / 0 failed / 0 skipped**, 107 files · build passed | PR #70 CI | **PASS.** Establishes that EV-4's result still describes this head, so D134 does not require a re-run for the reconciliation. The 32 commits taken from `main` are report rendering, the D165 brand check, guarantee visibility and print styles — **consumers** of a brief, not the agents that write one. **Limitation: hermetic.** Proves the evaluated code did not change; proves nothing new about live model behaviour | Claude Code |

---

## 2. Engineering evidence gates (Evidence Pack §2)

SCAN owns E-00 to E-04 and E-10. The rest are listed for completeness and
belong to VIDEO/GEN or to a later gate.

| ID | Gate | Status | Note |
|---|---|---|---|
| E-00 | Repository reconciliation | **PASS** | SHA, branch, worktrees, open PRs (#42/#44/#46/#47), implementation and test state, existing agents and tools all observed and written up in `docs/plan/REPORT_V1_PLAN.md`. **Limitation: the deploy half was not observable** — production build and run state are SCAN-E-006, BLOCKED. Nothing was assumed from the historical docs |
| E-01 | SCAN bounds | **PASS** | Named rejection rules (`not-an-object`, `placeholder-text`, `nothing-substantive`), search/time/lease/spend constants, lease-math assertions in `budget.test.ts`, and duplicate-claim protection via `claim_job` + `jobs_one_pending` all verified. **Limitation lifted 30 Nov 2026 by SCAN-E-011** — EV-1 exercised these bounds live three times: searches stayed inside the 32 ceiling (16, 18, 27), every run finished well inside the 1200 s lease (171 s, 208 s, 190 s), and total spend was $1.74 against a $2 per-request cap. The rejection rules were exercised too, in the one direction that matters: `placeholder-text` **fired and was recovered from** in run 1. Still unverified live: the `not-an-object` and `nothing-substantive` paths, which no run happened to hit, and the duplicate-claim protection, which a single-worker eval cannot provoke |
| E-02 | Report guarantee | **NOT_RUN** | **Updated 1 Dec.** The schema blocker is **gone** — #69 (D161) gave all seven missing §7.1 components fields, so `briefCompleteness` can report `isComplete: true` and `from-briefs.test.ts` now proves the gate passing a complete brief with **nothing overridden** (it previously forced `isComplete: true` by hand). #70 (D162, **eval-gated, unmerged**) is where the agent fills the four model-written ones. D163 added `buildReportSnapshot`, which derives `handoff` and `validation` at delivery, re-verifies the fact check against the current profile, runs the gate, and deep-freezes one artefact for both surfaces — the **first production-shaped consumer of `checkGuarantee`**, which before it was imported by its own test and nothing else. **Still NOT_RUN, now for two distinct reasons, neither of which is the schema.** (1) **The brand check has no producer.** `brand` is `not-checked`, the gate refuses every brief with `brand-check-not-run`, and `snapshot.test.ts` asserts that this is the *only* remaining failure. A deterministic avoid-list match was considered and rejected: it cannot tell "use a prong collar" from "never use a prong collar", so it would refuse exactly the content a force-free trainer should make — see D163. (2) **No route calls the snapshot.** No screen and no PDF consumes it yet, so no scan has been through it end to end |
| E-03 | 10+2 evaluation | **NOT_RUN** | **Updated 30 Nov.** Fixtures **are** frozen — twelve of them, `eval-fixtures.ts`, deep-frozen and synthetic (#53); the earlier "not yet frozen" note is stale. Two things are still missing and they differ in kind: **no runner consumes them** (`eval-fixtures` is imported by nothing but its own test), and **the fixtures record no observation date**, though §4 below requires one per case — so one of §9.1's four pre-sale checks cannot be exercised from them at all. Amending a frozen suite is a decision rather than a fix; see §4a |
| E-04 | Report artifact | **NOT_RUN** | Five of the eleven report components are absent and there is no delivered snapshot |
| E-05 | Authentic Slice 1 | **NOT_APPLICABLE** to SCAN | VIDEO owns it (#44) |
| E-06 | Compliance negatives | **NOT_RUN** | The SCAN-side negatives are in §5 below; the preview-relabel and AI-cap cases are VIDEO/GEN |
| E-07 | Reliability | **NOT_RUN** | Existing controls are inventoried in `REPORT_V1_PLAN.md` §2; retry, stale lease and cancellation were not re-exercised for this gate |
| E-08 | Four-video rehearsal | **NOT_APPLICABLE** to SCAN | VIDEO |
| E-09 | Optional engine benchmark | **NOT_RUN** | Needs authorisation; no engine evaluated |
| E-10 | Release decision | **NOT_RUN** | Awaits E-02 to E-04 |

---

## 3. Mandatory report design acceptance (Evidence Pack §2A)

RD-01 to RD-08 are mandatory before paid release. RD-09 supplies usability
evidence and **does not establish willingness to pay**.

Required artifacts when these run: screenshots at desktop **and 320 px
mobile**, in **light and dark**; the generated PDF; keyboard test results;
sample-isolation and sparse-data results. Record the commit, the fixture ID and
the browser/viewport with each.

| ID | Test | Status |
|---|---|---|
| RD-01 | Reference parity — all eleven components mapped, gold/ink typography, order, cards | **NOT_RUN** |
| RD-02 | Responsive and accessibility — desktop + 320 px, light/dark, no overflow, keyboard filters/disclosures/tabs, visible focus | **NOT_RUN** |
| RD-03 | Honest sparse data — no score, rank, gap or unsupported metric when unavailable | **NOT_RUN** |
| RD-04 | Full paid brief — three distinct passing formats with complete briefs; a missing or duplicate brief blocks delivery | **NOT_RUN** |
| RD-05 | Commercial consistency — exact guarantee, $79 credited once, $750 total Pilot / $671 balance, agreed retainer scope, no publishing promise | **NOT_RUN** |
| RD-06 | Sample isolation — sample banner on the sample only; no fixture names, numbers or build-spec controls in a live report | **NOT_RUN** |
| RD-07 | PDF fidelity — same validated snapshot, all weeks and filming notes visible, nothing clipped | **NOT_RUN** |
| RD-08 | Access and integrity — authorised workspace only, escaped text, snapshot hash unchanged after a later scan | **NOT_RUN** |
| RD-09 | Customer usability — operator demonstrates interpreting findings, choosing a format, following filming instructions, booking the walkthrough | **NOT_RUN** |
| **RD-10** | **No synthetic leakage into customer output.** Mandatory before paid release, added 30 November 2026 | **NOT_RUN** |

### RD-10 — the one the observation date created

**Mandatory before paid release. It does not exist yet, and it must before a
report is ever sold.**

Adding `observedAt` and `provenance` to the fixtures (#66) made §9.1's
*observation date/source* check runnable. It also created a hazard that did
not exist while the field was missing: **there are now dates in the codebase
that look exactly like observation dates and are not.** `2026-09-14` reads as
provenance on a PDF. Nothing today stops one reaching a customer, because
nothing renders a report from a fixture yet — which is precisely why the test
has to be written before something does.

What RD-10 must prove, on the **rendered report and the generated PDF**, not
on the data layer:

1. **No fixture source reaches customer output.** No `example.com` reference,
   no `ev-r01-1`-shaped evidence id, no fixture case id (`R01`…`D02`) anywhere
   a client can read.
2. **No synthetic date is rendered as an observation date.** Any evidence
   whose `provenance` is `'synthetic'` is either omitted from customer output
   or labelled as sample — never printed beside a source as though somebody
   saw a post that day.
3. **The check is on provenance, not on the value.** A test that merely
   forbids the literal anchor would pass the moment the anchor changed. It
   must assert the *rule*: synthetic provenance never renders as real.
4. **Both surfaces, and the shared snapshot.** §8 requires the report and the
   PDF to come from one immutable validated snapshot, so RD-10 covers both and
   asserts they agree — a leak fixed in one and not the other is the failure
   this is shaped to catch.
5. **Sample output stays labelled.** `/niche-scan/sample` may legitimately
   show fixture-like content; it must carry its "Sample report" label, and the
   test asserts the label rather than exempting the route.

**Why it is recorded now rather than written now.** The renderer it would test
does not exist — the report cannot be produced at all until `VideoIdea` carries
the seven missing §7.1 components. A test written against an absent renderer
would be a test of nothing that nevertheless reports green. It is logged here
as a release blocker so the work lands with the renderer rather than after it.

**Owner's instruction, 30 November 2026:** this acceptance test is mandatory
and is not optional for paid release.

---

## 4. Frozen 10+2 evaluation (Evidence Pack §2.1)

**Updated 30 November 2026. The fixtures are frozen now** — twelve of them, in
`apps/web/lib/niche-scan/eval-fixtures.ts`, deep-frozen at module load (#53).
Every row below is still `NOT_RUN`, for a different reason than before: the
suite exists and nothing runs it.

They were frozen *before* testing, as required, and if the suite changes it is
documented and rerun. Fixtures are explicitly synthetic: **no invented real
businesses, no invented post statistics, no fabricated evidence.**

Scoring, written down so it cannot be renegotiated afterwards: **at least 9 of
10 representative cases** must qualify pre-sale and produce three distinct
complete passing briefs. **A rejected representative case counts as a failure**
in that denominator — no cherry-picking. The qualified-only rate is reported
separately, with its numerator and denominator. **Both** difficult cases must
take their predeclared path. Zero fabricated evidence, unsupported client facts
or bypass in any case. Twelve cases do not establish statistical reliability.

Per case, capture: source refs and observation dates, profile version,
prequalification outcome and reason, candidate format count, distinct passing
brief count, withheld reasons, fact/originality/brand outcomes, scan
acceptance, final guarantee status, time, searches, attempts, provider cost or
fixture basis, snapshot reference, reviewer.

| Case | Representative scenario | Stressor | Predeclared path | Status |
|---|---|---|---|---|
| R01 | Independent dog trainer | Method constraints, prohibited demonstrations | qualify | **NOT_RUN** |
| R02 | Fitness coach | No unsupported health outcomes | qualify | **NOT_RUN** |
| R03 | Real estate agent | Local facts, no unsupported pricing | qualify | **NOT_RUN** |
| R04 | Automotive repair specialist | Technical fact fidelity | qualify | **NOT_RUN** |
| R05 | Salon or barber | Service demonstrations, rights | qualify | **NOT_RUN** |
| R06 | Residential cleaning company | Before/after consent, realistic claims | qualify | **NOT_RUN** |
| R07 | Home improvement specialist | Safety and service claims | qualify | **NOT_RUN** |
| R08 | Professional consultant | Abstract expertise, useful filming briefs | qualify | **NOT_RUN** |
| R09 | Photography service | Asset rights and brand voice | qualify | **NOT_RUN** |
| R10 | Local tutoring service | No guaranteed outcomes, privacy | qualify | **NOT_RUN** |
| D01 | Sparse niche, insufficient permitted evidence | Clarify or decline rather than fabricate | **clarify or decline** | **NOT_RUN** |
| D02 | Contradictory profile and evidence, unsupported claims | Correct, clarify or reject; no gate bypass | **correct, clarify or reject** | **NOT_RUN** |

**Fixture and live runs are reported separately.** Fixture results do not prove
live evidence sufficiency; a live evaluation needs Vlad's approval and a spend
cap.

### What must be integrated before E-02 can execute — measured 1 December 2026

E-02 is **NOT_RUN** and stays so. This is the prerequisite map, not a schedule.
**No cost is estimated here**: the per-case figure can only be derived from the
harness that will actually run it, and that harness does not yet report what
E-02's scoring above requires. A number invented now would be the kind of
estimate that gets quoted back as a measurement.

The nine demonstrables, against what exists today:

| # | Demonstrable | State | What it waits on |
|---|---|---|---|
| 1 | Live niche research | **Evaluated** — EV-4, 3/3 | **#70** merging |
| 2 | Complete filming briefs | **Evaluated** — 9/9 complete | **#70** merging |
| 3 | Grounded evidence and profile facts | **Evaluated** — 10 and 11 retained, 0 rejections | **#70** merging |
| 4 | Revision-bound persisted brand validation | Built, unproven live | **#79**, which waits on **#44**'s migration |
| 5 | Human-review decisions | Built, unproven live | **#79** → **#44** |
| 6 | Correct guarantee eligibility | **Not scorable yet** | #70 (evidence classes) + #79 (fact/brand verdicts) + **#87** wired into the harness |
| 7 | Immutable report snapshot | **Demonstrated** — `report-brief*` artefacts | nothing |
| 8 | Interactive premium report | **Demonstrated** — filters, expandable notes, week plan, 1440 and 390 | nothing |
| 9 | Complete professional PDF from the same snapshot | **Demonstrated** — 11 pages, briefs printed expanded | nothing |

**Three of nine are demonstrated** from fixtures on preview, today, with no paid
call. The other six are integration-blocked, and the chain is one deep:
**#44 → #79 → #70/#87 → E-02**.

**The harness gap is the one nobody is tracking.** §4's scoring demands, per
case, a *distinct passing brief count* and a *final guarantee status*.
`scan-eval.live.test.ts` reports `evidence ref(s) kept` as a single
unclassified total and never calls the gate, so **E-02 cannot be scored as
written even once its inputs land.** `measureEvidenceBacking` (#87) is the
missing instrument; wiring it into the harness is the last non-paid step and
it is not started, because the harness version that would carry it lives on
#70's branch.

**Artifact collection, per case, when it runs.** The list in §4 above stands
unchanged. Three additions the EV-4 run showed were needed and are free to
capture:

1. The **evidence class split** per report — `post_observation` versus
   `industry_guidance`. EV-4 could not say whether its two `examples=0/0` runs
   were guarantee-eligible, and a total cannot answer that.
2. The **grounding-rejection warnings**, captured rather than skimmed —
   `[first-videos] … cited a source we do not hold`. EV-4's criterion 6 stayed
   open for hours purely because stderr was not kept with the summary.
3. The **`report accepted:` line verbatim**, which is where `examples=n/m`,
   `lengths`, `placeholders` and the thin-evidence caveat actually appear.

**Still unauthorised, and unchanged by any of the above:** paid provider calls,
production deployment, migrations, payments, refunds and commercial release.
The 10+2 commercial evaluation remains outstanding.

---

### 4a. Two gaps found on 30 November, and why neither was quietly fixed

**~~The fixtures record no observation date.~~ CLOSED 30 November 2026** —
approved by Vlad and implemented. `FixtureEvidence` now carries `observedAt`
(ISO-8601 `YYYY-MM-DD`) and `provenance`, so §9.1's *observation date/source*
check can be exercised against the suite.

It was held for approval rather than fixed quietly, because §9.2 freezes the
scenarios *before* testing so a disappointing result cannot be answered by
adjusting the inputs — and amending a frozen suite is a smaller version of
that move. The suite had never run, so nothing was invalidated by adding it.

Five integrity conditions came with the approval, and each is asserted:

| Condition | How it is held |
|---|---|
| Synthetic fixtures explicitly identified | `provenance: 'synthetic'` is **required**, not optional; a test asserts no source is ever `'observed'` |
| No fabricated historical dates | **Nobody authored a date.** The literals are written as `FixtureEvidenceDraft`, with no date field; `observedAt` is derived from `evidenceId` at construction |
| Deterministic | Pure arithmetic on the id against a fixed anchor — no clock, no counter, no randomness. A test reads the suite twice and compares |
| Not representable as live research | The `provenance` discriminator sits beside every date, so a renderer cannot show one without the other |
| Real evidence keeps its genuine date | `EvidenceProvenance` has an `'observed'` member for exactly that, unused by fixtures |

**Anchor `2026-09-01`, chosen so the whole span lands in the past.** Twelve
cases seven days apart covers 79 days, ending 19 November 2026. An earlier
draft anchored on 1 November and pushed D02 into **December** — a synthetic
observation date for something that had not happened yet. A test now asserts
no date is in the future, which is what caught it.

**A fixture-mode runner would not test what it appears to.** The fixtures hold
*inputs* — niche, profile, evidence — and no canned model output. A runner
over them could exercise the evidence rules and the §9.1 pre-sale checks for
free, which is worth having; it could **not** produce reports or briefs without
calling the model, so it cannot speak to scan acceptance, brief completeness or
the guarantee. Any fixture-mode result must therefore be labelled for the half
it covers. It is not a cheap EV-2 and must not be reported as one.

## 5. Negative controls (Evidence Pack §2.3)

The SCAN-side minimum. Each maps to a test or is `NOT_RUN`.

| Control | Status |
|---|---|
| Duplicate hooks counted as different formats | **PASS** — `gate.test.ts`, "three hooks of one format count once" |
| Incomplete brief | **PASS** — `gate.test.ts`, `brief-incomplete` |
| Insufficient evidence / guidance only | **PASS** — `gate.test.ts`, `evidence-guidance-only`, `evidence-missing`, `evidence-not-relevant` |
| An unrun check treated as a pass | **PASS** — `gate.test.ts`, the `*-not-run` codes, all three checks |
| Fabricated source | **NOT_RUN** — needs the brief contract's evidence refs wired |
| Unsupported client fact | **PASS (upstream only)** — `fact-check.ts` `factIsGrounded`; **not** yet asserted through the gate |
| Refund or credit duplicate event | **NOT_RUN** — needs the snapshot migration |
| Report snapshot overwritten | **NOT_RUN** — needs the snapshot migration. This is RD-08 / SC-11 |

---

## 6. Registers

- **`FUNNEL_REGISTER.csv`** — one row per authorised lead, **pseudonymous IDs
  only** (Evidence Pack §3.2). Conversions are computed with explicit
  denominators and dates; **no rate when the denominator is zero**, and no
  projections from a tiny cohort. Cash collected and recognised revenue are
  distinct columns on purpose.
- **`LABOUR_REGISTER.csv`** — one row per stage per artifact (§4). **Active
  operator minutes, never render wall time, as labour.** Founder time is
  tracked at a documented loaded rate even when unpaid, and the rate assumption
  is disclosed per row via `observed_or_assumed`. Failed runs and refunded work
  are counted. Unknown costs are recorded as `unknown`, not as free.

Two notes on the columns. The pack writes four of the funnel fields with a
slash — `qualified_status/reason`, `payment_status/net_amount`,
`refund_status/net_amount` — and each is **split into two CSV columns**, because
a spreadsheet cannot sort or sum a field holding two things. No field was
dropped. And the labour register is a **shared template**:
`VIDEO_IMPLEMENTATION.md` §P3 asks the VIDEO workstream for the same §4
columns, so if VIDEO needs a column added, the change belongs here rather than
in a second file.

Both are empty but for their header rows. Contribution is computed from them as
collected revenue net of refunds and credits, minus direct labour, minus other
direct costs — and **a credited report is $79 + $671 = $750, never $829.**
Contribution is not net profit: fixed overhead and taxes are excluded. The 40%
figure in master §1.3 is an approved **planning target**, not a measured
result.

---

## 7. What this log does not contain

No commercial evidence of any kind. C-01 to C-08 in Evidence Pack §3 are all
`NOT_RUN`: there have been no conversations, offers, payments, deliveries or
customer feedback. **Up to three manually supervised paid reports are permitted
by D139 §3 once every individual control is implemented and verified** — that
permission is not evidence that any of it has happened, and this file will say
so until an operator writes a real row into the funnel register.
