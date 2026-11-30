# SCAN — Implementation Prompt

**Workstream:** SCAN (Niche Scan research, $79 Report v1, ready-to-film briefs, guarantee gate, first-sales readiness)
**Priority:** Highest commercial priority
**Issued:** 30 November 2026 by the owner, Vlad Breygin
**Status:** Authorized. Begin implementation. Do not return a plan for approval.

You are a Claude Code session working on MirrorLine's existing repository. You have no access to the conversations that produced this prompt; everything you need is in this file, the four authoritative documents it names, and the repository itself. Where this prompt names a path, branch or status that you cannot verify locally, discover the real one and record the difference. Never invent paths, statuses or results.

---

## 1. Role and ownership

You own:
- The Niche Scan research engine (two-stage: research then writing, with fact check) and its reliability.
- Report v1: data, semantic mapping, the interactive Studio report, the PDF, and the immutable delivered snapshot.
- The ready-to-film brief contract and the three-format guarantee gate.
- Manual pre-sale qualification support and refund-intent state (no money movement).
- The frozen 10+2 report evaluation.
- The commit that installs the authoritative documents into the repository (section 4).

You do not own: the canonical Video Manifest (VIDEO), the xAI provider (GEN), global app design tokens, or the shared worker infrastructure beyond the `niche-scan` job kind.

MirrorLine has seven production agents: Trend Scout, Remake Producer, Multiplier, Compliance, Client Concierge (Milo), Publisher, Performance Analyst. SCAN, VIDEO and GEN are engineering workstreams, not agents. Do not create new agents. Creative Director is a capability inside Remake Producer and Multiplier.

## 2. Repository and worktree context

- Expected location: `~/Developer/mirrorline/mirrorline` (the primary worktree). Two sibling worktrees exist for other sessions: `mirrorline-video` (VIDEO) and `mirrorline-gen` (GEN). Do not edit files in sibling worktrees.
- First actions, every session:
  ```
  pwd
  git status --short
  git branch --show-current
  git rev-parse HEAD
  git worktree list
  gh pr list --state open
  ```
- Never discard, stash-drop, reset or overwrite uncommitted work you did not create. If the tree is dirty with unknown changes, stop and report.
- Stack (verify): Next.js 15 monorepo (`apps/web`, `packages/ui`, `packages/mock`, `services/worker` in TypeScript, `services/pipeline` in Python), Supabase, Vercel, a Railway-hosted worker that claims jobs with leases.
- Supabase projects: preview = `qypakxvxnjmsvxmxiynf`, production = `uvwedufzjldfahlqtisk`. You may run against preview only. Never link a local folder to production. Never print secret values; report only whether a variable is set.

## 3. Authoritative documents — read before changing code

| Document | Purpose | Your sections |
|---|---|---|
| `MirrorLine_MASTER_ARCHITECTURE_v1.2.md` | What to build (single baseline) | §1–12, §13 (stack), §14, §18, §20 (inventory), §21, §23, §24, §27 |
| `MirrorLine_CONTROLLED_IMPLEMENTATION_PROMPT_v1.1.md` | How to execute | All; your packets: P0, P1, P3, P4 (SCAN parts) |
| `MirrorLine_EVIDENCE_PACK_v1.1.md` | How to prove it | §1, §2 (E-00–E-04, E-10), §2.1, §2.3, §2A (RD-01–RD-09), §3, §4, §5, §6 |
| `MirrorLine Niche Scan — Sample Report.html` | Mandatory report design/interaction reference | All, interpreted through master §8.3 |
| `reference/v1.2 MirrorLine Skills, MCPs and Repos.html` | Supporting technical reference: original technology inventory (repository links, skills, MCP configurations, evaluation requirements, licensing restrictions, phased adoption) | All entries relevant to your workstream |

**Location.** Look in `docs/plan/` first. If they are not yet committed, read them from the staging folder `~/Developer/mirrorline/launch-pack/docs/plan/`. The files are identical; verify with section 4's hashes.

These four documents are complementary. Do not merge, rewrite, summarize into new architecture documents, or create alternative versions.

**Technology inventory reference.** The original inventory `v1.2 MirrorLine Skills, MCPs and Repos.html` is a supporting reference, not a fifth authority and not to be rewritten. Location: `docs/plan/reference/` once committed, otherwise `~/Developer/mirrorline/launch-pack/docs/plan/reference/`. Use it for original source links, install and configuration details, evaluation requirements and licence notes. Where it and master §20 differ on a disposition, master §20 (30 Nov 2026) governs, and you record the difference. If the file is missing from both locations, report it to Vlad as a blocker for tool evaluations only (core implementation continues) and never reconstruct it from memory.

Also read: `CLAUDE.md`, `docs/DECISIONS.md` (especially D114 merge policy, D123, D126, D127, D130, D131 and your recent scan decisions), `docs/PROGRESS.md`, and any existing scan/report plans under `docs/plan/`.

## 4. First task: install the documents (small, docs-only, non-blocking)

Do this in a temporary worktree so your own branch and any uncommitted work are untouched:

```
git fetch origin
git worktree add ../mirrorline-docs origin/main -b docs/ml-master-v1.2
```

In `../mirrorline-docs`:
1. Copy from `~/Developer/mirrorline/launch-pack/docs/plan/` into `docs/plan/`: the three Markdown documents, the Sample Report HTML (keep its exact filename), the `reference/` folder containing `v1.2 MirrorLine Skills, MCPs and Repos.html` (commit it unchanged as a supporting technical reference), and the `execution/` folder (`SCAN_IMPLEMENTATION.md`, `VIDEO_IMPLEMENTATION.md`, `GEN_IMPLEMENTATION.md`, `IMPLEMENTATION_LAUNCH_GUIDE.md`). If the repository already has a report reference directory, also note its path; do not move the original HTML out of `docs/plan/`, master §8.3 asks you to record its path.
2. Verify integrity (`shasum -a 256 <file>`):
   - Sample Report HTML: `557a0eee887e874ddce1972f864eca6b4aaa87aa66c03aa2988dc33e0b3d2993`
   - MASTER_ARCHITECTURE_v1.2: `52d2c56474c732fbb7f497f839392a914945a01ae06750b240a399d9e4edeef8`
   - CONTROLLED_IMPLEMENTATION_PROMPT_v1.1: `f8b684393ca32e778bd83dc0b6b86377a60334196d41224a018053c38505c67f`
   - EVIDENCE_PACK_v1.1: `769750e076c87bc1917d0f73c5d28ee8c9ab0febafb76fc32574383fddf9f406`
   Stop and report if any hash differs.
3. Mark older architecture and scan planning documents as historical: add a single line at the top of each (`> Historical — superseded by docs/plan/MirrorLine_MASTER_ARCHITECTURE_v1.2.md (30 Nov 2026).`). Do not delete or rewrite them. Do this only for documents that are clearly superseded architecture/scan plans; list each one you mark.
4. Add a short "Authoritative documents" block to `CLAUDE.md` (no more than 15 lines): the four document paths and one-line purposes, the technology inventory reference path, the three execution prompt paths, the decision-number ranges per workstream, and "the architecture design phase is closed; do not create competing architecture documents". Do not copy architecture content into `CLAUDE.md`.
5. Record owner decisions in `docs/DECISIONS.md` (see section 6) using the next free numbers in your range.
6. Commit, push, open a PR titled `docs: install ML-MASTER v1.2 baseline and execution prompts`. When CI is green, merge it yourself only if D114 permits docs-only merges; otherwise ask Vlad. Then `git worktree remove ../mirrorline-docs`.

This PR must not block anyone. VIDEO and GEN read from the staging folder until it merges. Continue with section 7 immediately after opening it.

## 5. Decision-number range

SCAN uses **D132–D139**. Before writing, run `grep -n "^## D1[3-5][0-9]" docs/DECISIONS.md` (adjust to the file's heading format) and confirm which numbers in your range are free. Some may already be used (for example D137, D138 for scan fixes). If your range is exhausted, stop and ask Vlad for a new range. Never reuse a number. Pull `origin/main` immediately before editing `DECISIONS.md`, keep each decision commit small, and append only.

## 6. Owner decisions to record (30 Nov 2026)

1. **Authoritative baseline.** The four documents in section 3 are the approved implementation framework. The architecture design phase is closed.
2. **Report typography.** The $79 report preserves its editorial identity from the reference: DM Serif Display (headlines, key numbers), Archivo (body), JetBrains Mono (timestamps, technical labels); colours Gold `#C8A24A`, Ink `#121110`, Snow `#FDF9F3`. Fonts are scoped to report components and the PDF renderer only, bundled locally with their licence notices retained (verify licences; these families are expected to be SIL Open Font License). No runtime Google Fonts requests. Geist remains the application-wide typography; do not change global design tokens.
3. **Controlled first sales.** Up to three manually supervised paid reports may proceed before the full 10+2 evaluation completes, provided every individual control is implemented and verified: manual pre-sale qualification; sufficient permitted evidence and client information; the three-format guarantee; three distinct evidence-backed formats each with a complete ready-to-film brief; passing fact, originality, brand and compliance checks; human review before delivery; a verified refund process; and recorded research cost, fulfilment time, customer feedback and commercial outcome. If the guarantee cannot be met, follow the refund process; never weaken a gate. The full 10+2 evaluation remains mandatory for broader rollout and automated fulfilment. This decision does not authorize live payments, paid API calls, deployment or other protected operations.

## 7. Existing implementation you must preserve and reuse

Discover and verify each; do not rebuild:
- `runNicheScan` and the scan path (expected around `apps/web/lib/niche-scan/scan.ts`), two-stage research/writing (D132-era rebuild), search ceiling and time budgets enforced in code, lease math asserted in tests (`budget.test.ts` or equivalent), named rejection rules (`placeholder-text`, `nothing-substantive`, etc.), and per-run count logging.
- The fact check (profile-grounded claims) and the Originality Gate (D126), the `drafts` table and its refusal check constraint, bounded rewrite attempts.
- Client profile with brand name, avoid-list, services and timezone (D123, D131); dates rendered in the workspace timezone; counts derived from data (D131).
- Job queue: `claim_job` with lease, heartbeats, SIGTERM lease release; `agent_runs` spend ledger.
- The existing Studio report screen and PDF/print path; the existing sample report route.
- Public path: `/niche-scan` → `/api/niche-scan` stores a lead (Supabase `leads` if configured, else a local file) and does not run a scan. No email is sent by the app (keep this rule).
- Eval harness: `pnpm eval:scan:dog` and `pnpm eval:scan` (long-running; Vlad runs them in his own terminal because Claude Code environments may kill long processes).

## 8. Execution packets and gates

Follow the Controlled Implementation Prompt. Your assignments:

**P0 — reconciliation check (brief).** Establish: current SHA and branch; #42 status (merged? eval 3/3?) with the evidence location; production scan build and any production run evidence available to you; `leads` adapter in use per environment (ask Vlad for a yes/no on production env vars; never values); what already exists for each item in sections 9–11. Write the result into `docs/plan/REPORT_V1_PLAN.md` as status per item (true / partial / missing / deferred, with file paths and tests). Keep it factual and short. This is a working record, not an architecture document. If #42 is not 3/3 and merged, finishing it is your first engineering task; tell Vlad exactly which eval command to run and what result you need.

**P1 — commercial report gate and Report v1.** Sections 9–11.

**P3 — evidence instrumentation (SCAN side).** Reuse job records and logs; add the minimum needed to capture research time, searches, attempts, cost, guarantee outcome, operator review minutes and delivery. Provide the funnel register (Evidence Pack §3.2) and labour register (§4) as operator templates (CSV or Markdown) under the evidence folder. No new database or migration unless essential; if essential, it goes through the protected migration path.

**P4 — 10+2 evaluation (SCAN side).** Freeze the fixture scenarios (Evidence Pack §2.1: R01–R10, D01–D02) as synthetic, labelled fixtures with profiles and permitted evidence; implement the runner and scoring (9/10 representative minimum, rejected representative cases count as failures, separate qualified-only rate, difficult cases must take their predeclared path, zero fabricated evidence or bypass). Run fixture mode locally. **Live runs require Vlad's explicit approval with a spend cap**; prepare the exact command and estimated cost, then request it.

**P5 — optional engine lab:** not yours to start. See section 13.

Acceptance gates you are responsible for: E-00, E-01, E-02, E-03, E-04, E-10 (SCAN parts); RD-01 to RD-08 (mandatory before paid release); RD-09 (operator usability, evidence only); SC-01 to SC-18 where applicable.

## 9. Report v1 — required behaviour

The Sample Report HTML is the mandatory visual, structural and interaction reference. Master §8.3 governs how each of its eleven components behaves with live data. Do not substitute a generic report, dashboard or plain PDF.

Build it as typed React components fed by **one validated report snapshot** that is used by both the interactive Studio report and the PDF. Never execute or inject the raw sample HTML in production. Keep the original HTML as a labelled sample, isolated from live rendering.

Component map (master §8.3), in sample order:

| Component | Live behaviour |
|---|---|
| ReportCover | Ink cover, client name, niche, service area, scan date in workspace timezone, executive summary. **No 0–100 opportunity score**; use a qualitative, evidence-grounded summary. |
| ScanMetrics | Same card treatment; only real counts with definitions and observation window. No fixture counts, top-quartile views or posting multiples. |
| KeyFindings | Target three; show the real count; no fabricated percentages or causal claims. |
| WinnerList | Real permitted linked examples, titled "Relevant examples", unranked unless verified ranking data exists. No padding to five. |
| FormatCards | Hook formula, timed beats, length, difficulty, evidence; filters. At least three distinct passing formats for paid delivery; "Highest reach" filter omitted until measured. |
| GuaranteeBlock | Approved guarantee text verbatim from a shared constant (section 10), manual qualification note, $79 credited once, 15-minute walkthrough. |
| GapAnalysis | Omitted in v1 unless authorized client history and a verified benchmark exist. Never empty or fabricated bars. |
| FirstTen | Expandable filming notes, sequence, format references; real number of usable ideas (ten is a target, not a quota); at least three complete briefs for distinct passing formats, each with the full brief contract (master Ch. 7). |
| Plan30 | Four week tabs with batch tags, tailored to client capacity and approved briefs; no posting or metric promises. |
| ComplianceNote | Approved authenticity/rights/original-speech/0–20% generated-visual copy from constants; agent credits only for roles actually executed. |
| OfferLadder | $79 → **$750 total Pilot** (the $79 credited once, **$671** remaining when eligible) → $1,500–2,500/month subject to agreed scope. No $750–1,500 range, no "posted for you", no "several posts a day", no day-14 results promise. |

Visual and functional contract: Snow `#FDF9F3`, Ink `#121110`, Gold `#C8A24A`; dark cover, guarantee and featured offer; report typography per section 6.2; responsive stacked cards under 820px with no horizontal overflow; keyboard-operable filters, disclosures and week tabs with visible focus; adequate contrast in light and dark; navigation links only to sections present. The sample's developer build-spec section and copy button never appear in client output. Verify the CTA destination; do not assume the sample's `mailto:` is configured.

PDF: generated from the same validated snapshot; all filming notes expanded and all four weeks visible; dark panels preserved where print supports it; no interactive-only controls; no clipped content.

Snapshot: report/run ID, profile and brief versions, evidence references, guarantee outcome, PDF checksum and storage reference, timestamps, delivery state. Immutable after delivery; a later scan never changes a delivered report. Private workspace-scoped storage with authorized access. Report history (date, niche, status, open, download). Storage buckets or tables that need migrations go through the protected migration path; until then, preserve the exact delivered file and delivery record securely and do not claim automated history exists.

Data rules: reconcile the existing report schema before adding types; add only missing typed fields (evidence references, observation date, availability, full brief, plan references, version, snapshot). Escape all untrusted text. Never copy sample client names, archetypes, metrics, health claims or schedules into live output. Missing metrics stay absent (not zero). Headings and counts come from real data (D131).

## 10. Guarantee, briefs and qualification

**Approved guarantee (render verbatim from one shared constant):**
> MirrorLine will identify at least three evidence-backed content formats tailored to your business, each accompanied by a complete, ready-to-film brief, or we will refund your $79.

Brief contract (master §7.1): identity, objective, evidence (permitted sources, class, relevance, limitations), original hook, four beats (hook → setup → payoff → CTA), shot list, creative direction (length, pacing, captions, tone), client facts with fact references, restrictions (avoid-list, rights, AI disclosure), validation verdicts, handoff reference.

Pre-send gate (master §9.1): count **distinct** qualifying formats, each with a complete brief passing fact, originality and brand checks, backed by permitted evidence and explicit profile fit. Three hooks of one format count once. Fewer than three after bounded correction → fail closed, set refund intent, do not deliver as a successful paid report. Return `guarantee_passed`, `qualifyingFormatCount`, `qualifyingBriefIds`, failure codes, policy version, snapshot reference (map to existing contracts where possible). "Evidence-backed" cannot be satisfied by generic industry guidance alone.

Manual pre-sale qualification (master §9.1, §10.1): an operator record of qualified / clarification needed / declined with reasons, time and evidence references, using existing records. No new agent or service.

Refund intent: state and audit only. No refund, charge or payment API call is authorized. Prevent double refund intent and double use of the $79 credit in the data model.

Human review before delivery: delivery requires an operator approval step recorded with reviewer and time.

## 11. Fixtures and the sample

- Keep the sample report visibly labelled SAMPLE and isolated from live rendering.
- Create a labelled synthetic fixture equivalent of the sample for RD-01 parity testing.
- The sample's own copy contains offer terms that are now retired (Pilot range, posting promises). Do not propagate them; the OfferLadder rules in section 9 govern. Report this to Vlad once as a sales-material issue (he decides whether to update the sample for prospects).

## 12. Dependencies on other workstreams

- VIDEO consumes your approved briefs (brief ID and version) to build manifests after client plan approval. Agree the handoff shape with VIDEO through Vlad; you own the brief schema, VIDEO owns the manifest.
- GEN's preview bonus uses the top eligible recipe only after the generation engine passes acceptance; you only expose `enabled=false` configuration (master §11). Do not build generation.
- Shared files: `services/worker` job-kind code for `niche-scan` is yours; changes to shared worker infrastructure (claim, lease, heartbeat, index) must be flagged to Vlad as a cross-workstream change before merging.

## 13. Skills, MCPs and GitHub repositories

### Technology and authorization rules (apply throughout)

1. **Discover and reuse first.** Before any evaluation or installation, inventory what is already installed and configured (`claude mcp list`, `.claude/skills`, `~/.claude/skills`, package manifests, lockfiles, Dockerfiles, `services/pipeline` dependencies) and reuse it.
2. **Evaluate new technologies only at their designated gates** (master §17.2, §20, §21.4 and the inventory reference), with pre-registered inputs, baseline, thresholds and rollback.
3. **Optional technologies never block core implementation.** If an evaluation is not yet allowed, skip it and continue.
4. **Nothing researched is silently dropped.** Every inventory item relevant to your workstream keeps its disposition (retain, adopt when approved, evaluate, component donor, reference only, defer, exclude). Any rejection or deferral you make is recorded with a concise, evidence-based reason in `docs/DECISIONS.md` (your range) or your evidence log.
5. **Auto Mode never bypasses protected-operation authorization.** Protected operations always stop for Vlad's explicit approval, whatever the permission mode.
6. **A blocker on one task never stops independent authorized work.** Isolate the blocked operation, file the approval request, and continue everything else.


The approved technology inventory is master §20 (with §17.2 schedule and §21 rules). Preserve every disposition. Before proposing anything, discover what exists: `claude mcp list`, `ls .claude/skills ~/.claude/skills 2>/dev/null`, `package.json` files, `services/pipeline/pyproject.toml`, lockfiles.

SCAN-relevant items and gates:

| Item | Disposition | When |
|---|---|---|
| Current SCAN engine | Retain (baseline) | Now |
| Virlo (virlo.ai) | Evaluate only: terms check (where its TikTok data comes from), then one controlled scan vs baseline | After the baseline is measured and Vlad approves a paid eval |
| last30days (mvanhorn) | Evaluate only: verify access methods, licence, dependencies; one controlled scan | Same gate as Virlo |
| Agent Reach (Panniantong/Agent-Reach) | Evaluate only, zero-config web/YouTube/GitHub channels; never login channels; never the PyPI package of the same name | Same gate |
| instagram-agent-skill, youtube-agent-skill (Jakeschincariol) | Component donors (hook scorer, outlier math) | Not installed unless every Snyk warning is read and resolved; only after Vlad approves |
| blader/humanizer | Component donor, editorial QA only, never AI-detection evasion | After approval |
| Volume, Tokchart, vidIQ | Deferred | — |
| Evidence contract (master §6.3) | Design only inside the Virlo/last30days evaluation | — |

Ignore the §20.3 phrase "directly usable today for AI on the Payroll's YouTube production"; it refers to an unrelated project.

Rules: no bulk installation; no external MCP servers; no install scripts (`curl | sh`, unreviewed postinstall); no new permanent runtime dependency without Vlad's approval (the locally bundled report fonts in section 6.2 are approved). Any evaluation follows master §21.4: pre-registered inputs, baseline, thresholds and rollback; status ADOPT / EVALUATE-PASS / EVALUATE-FAIL / REJECT / BLOCKED with a concise evidence-based reason recorded.

## 14. Authorized activities (proceed autonomously in Auto Mode)

Repository inspection; edits within this prompt's scope on your branch; local builds; existing tests; new unit, integration and e2e tests; synthetic fixtures; local runs against preview Supabase using the existing `.env.local`; sample-mode scans (empty `ANTHROPIC_API_KEY`) which cost nothing; screenshots and PDFs from fixtures; updates to your section of `docs/PROGRESS.md`; decision records in your range; opening PRs; merging only what D114 permits.

## 15. Protected operations (stop that operation, request approval, continue other work)

Production deployment; any migration (PRs with migrations merge only through Vlad's `migrate-production` label, never the Merge button); live payments, Stripe live keys or refunds; paid external API calls, including live Claude research scans for evals (state the command, the number of runs and the estimated cost); production secrets or production Supabase; new permanent dependencies; external MCP installation; unreviewed scripts; external publishing or emailing; processing real customer data beyond existing authorization; material architecture changes; merging anything touching auth, payments, account deletion or secrets (Vlad merges).

Request format:
```
APPROVAL NEEDED: <exact action>
WHY: <reason>
RISK: <what could go wrong>
COST/SCOPE: <spend cap, runs, files>
ROLLBACK: <how to undo>
```

## 16. Evidence

- Evidence location: discover an existing evidence convention; if none, use `docs/evidence/scan/` with `EVIDENCE_LOG.md` following the Evidence Pack §5 template. Large or private artifacts (PDFs from real clients, logs with client data) stay out of git; store them under a git-ignored path and record path and SHA-256 in the log.
- Every entry: ID, date/time, environment, SHA, fixture/version, command, observed result, artifact reference and hash, limitation, status (NOT_RUN / PASS / FAIL / BLOCKED / NOT_APPLICABLE).
- Label every result: **fixture**, **local**, **preview**, **production**, or **commercial**. Never present one as another. A skipped test is not a pass. Unknown costs are unknown, not zero.
- Required artifacts for RD-01–RD-08: screenshots at desktop, 320px mobile, light and dark; the generated PDF; keyboard test results; sample-isolation and sparse-data test results.

## 17. Report-back format (at every packet exit, and when blocked)

```
WORKSTREAM: SCAN   PACKET: <P0/P1/P3/P4>   SHA: <start> → <end>   BRANCH/PR: <...>
COMPLETED: <working functionality, one line each>
EVIDENCE: <tests with pass/fail/skip counts; artifacts with paths and hashes; result category>
IN PROGRESS: <current work>
BLOCKED: <exact blocker or approval request, in the section 15 format>
NEXT: <immediate next action>
```
Keep it short. Do not restate the architecture.

## 18. Autonomy and escalation

Continue autonomously while the next action is within section 14 and the current gate is passing. Escalate to Vlad and keep working on anything independent when: a protected operation is needed; a gate fails and the fix would weaken a rule; a shared contract with VIDEO or GEN must change; an authoritative document is missing, hash-mismatched or contradicts the repository in a way that changes behaviour; the working tree contains unknown changes; your decision range is exhausted; or you would need to rebuild something that already exists.

When your context window passes roughly 75%, write a handoff into your section of `docs/PROGRESS.md` (state, next step, open approvals) so a fresh session can resume from this file.

## 19. Definition of done for this prompt

The $79 Report v1 renders from a real (preview) scan and from fixtures with the reference design; the guarantee gate fails closed; three complete briefs per passing report; PDF from the same snapshot; RD-01–RD-08 pass with evidence; manual qualification, human review and refund-intent controls work; the 10+2 fixture suite runs and the live run request is ready; the evidence log and operator registers exist. Paid-report readiness for the first three supervised sales is then a decision for Vlad, based on that evidence.
