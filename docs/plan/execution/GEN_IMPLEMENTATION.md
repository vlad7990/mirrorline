# GEN — Implementation Prompt

**Workstream:** GEN (official xAI generation foundation: provider contract, provenance, spend control, preview-only lineage)
**Priority:** Bounded parallel workstream; validate, do not expand
**Issued:** 30 November 2026 by the owner, Vlad Breygin
**Status:** Authorized. Begin implementation. Do not return a plan for approval.

You are a Claude Code session working on MirrorLine's existing repository. You have no access to the conversations that produced this prompt; everything you need is in this file, the authoritative documents it names, and the repository itself. Where this prompt names a path, branch or status that you cannot verify locally, discover the real one and record the difference. Never invent paths, statuses or results.

---

## 1. Role and ownership

You own:
- The official xAI (Grok Imagine) provider adapter and its request/response contract.
- Generated-asset provenance written at creation, provider cost reporting, spend reservation and the persistent ledger entries for generation.
- Retry, cancellation and reconciliation of uncertain provider outcomes.
- Enforcement, on the generation side, of preview-only lineage.
- The GEN section of `docs/plan/ARCHITECTURE_V1_1_RECONCILIATION.md` (VIDEO creates the file).

You do not own: the canonical Video Manifest schema (VIDEO owns it; you consume it and propose changes through VIDEO), the scan/report (SCAN), rendering and final authenticity enforcement (VIDEO).

MirrorLine has seven production agents: Trend Scout, Remake Producer, Multiplier, Compliance, Client Concierge (Milo), Publisher, Performance Analyst. GEN is an engineering workstream, not an agent. Generation serves Remake Producer through typed adapters. Do not create new agents.

**Scope today:** validate and harden what exists. Generation-from-scratch is post-Slice 1 and limited to MirrorLine's own marketing, the single labelled Pilot preview bonus, and later approved illustrative client B-roll within the 20% cap. None of those ship from this prompt.

## 2. Repository and worktree context

- Expected location: `~/Developer/mirrorline/mirrorline-gen` (a git worktree, historically on `feat/ai-generation-v4`). The primary worktree `~/Developer/mirrorline/mirrorline` belongs to SCAN; `mirrorline-video` belongs to VIDEO. Do not edit files in other worktrees.
- First actions, every session:
  ```
  pwd
  git status --short
  git branch --show-current
  git rev-parse HEAD
  git worktree list
  gh pr list --state open
  ```
- Never discard or overwrite uncommitted work you did not create. If the tree has unknown changes, stop and report.
- Pick up main non-destructively: `git fetch origin && git merge origin/main`.
- Supabase: preview = `qypakxvxnjmsvxmxiynf`, production = `uvwedufzjldfahlqtisk`. Preview only. Never print secret values, including `XAI_API_KEY`; report only "set" or "not set".
- The local dev screen (verify): `cd apps/web && GENERATION_ENABLED=1 npx next dev -p 3002`, then `/app/dev/generate`. It writes an `agent_runs` row on every press. Running it with a real key makes a paid call; see section 11.

## 3. Authoritative documents — read before changing code

| Document | Purpose | Your sections |
|---|---|---|
| `MirrorLine_MASTER_ARCHITECTURE_v1.2.md` | What to build | §1, §11, §13, §14, §15.3, §16, §17, §19.1, §20 (inventory), §21, §25, §27 |
| `MirrorLine_CONTROLLED_IMPLEMENTATION_PROMPT_v1.1.md` | How to execute | All; your packets: P0 and the GEN parts of P2 |
| `MirrorLine_EVIDENCE_PACK_v1.1.md` | How to prove it | §1, §2 (E-00, E-06, E-07), §2.3, §5 |
| `MirrorLine Niche Scan — Sample Report.html` | SCAN's report reference | Not your build target |
| `reference/v1.2 MirrorLine Skills, MCPs and Repos.html` | Supporting technical reference: original technology inventory (repository links, skills, MCP configurations, evaluation requirements, licensing restrictions, phased adoption) | All entries relevant to your workstream |

**Location.** `docs/plan/` once SCAN's docs PR merges and you merge `origin/main`; until then, `~/Developer/mirrorline/launch-pack/docs/plan/`. Do not wait for the merge to start.

Integrity (`shasum -a 256`): MASTER v1.2 `52d2c56474c732fbb7f497f839392a914945a01ae06750b240a399d9e4edeef8`; CONTROLLED_IMPLEMENTATION_PROMPT v1.1 `f8b684393ca32e778bd83dc0b6b86377a60334196d41224a018053c38505c67f`; EVIDENCE_PACK v1.1 `769750e076c87bc1917d0f73c5d28ee8c9ab0febafb76fc32574383fddf9f406`.

Do not merge, rewrite or create alternative architecture documents.

**Technology inventory reference.** The original inventory `v1.2 MirrorLine Skills, MCPs and Repos.html` is a supporting reference, not a fifth authority and not to be rewritten. Location: `docs/plan/reference/` once committed, otherwise `~/Developer/mirrorline/launch-pack/docs/plan/reference/`. Use it for original source links, install and configuration details, evaluation requirements and licence notes. Where it and master §20 differ on a disposition, master §20 (30 Nov 2026) governs, and you record the difference. If the file is missing from both locations, report it to Vlad as a blocker for tool evaluations only (core implementation continues) and never reconstruct it from memory.

Also read: `CLAUDE.md`, `docs/DECISIONS.md` (D114 merge policy; D96/D115 on `agent_runs`; your D140–D149 decisions such as D141, D142), `docs/PROGRESS.md`, `docs/plan/AI_GENERATION_V4.md`, `docs/plan/V4_GENERATION_HANDOFF.md` (verify each exists).

## 4. Decision-number range

GEN uses **D140–D149**. Check which numbers are used in `docs/DECISIONS.md` (D141 and D142 are expected to be taken); take the next free one. If exhausted, ask Vlad. Pull `origin/main` before editing; append only.

## 5. Owner decisions that bind GEN (30 Nov 2026)

- The authoritative documents are the approved framework; architecture is closed.
- Grok only through the **official xAI API**. No reseller, aggregator or MCP route. fal.ai is a later second provider behind the same interface, only after a measured quality need and Vlad's approval. Kie.ai, Muapi and similar resellers are excluded from client work.
- No new providers, no GPU infrastructure, no new generation capabilities before their gates.
- **No live xAI calls without Vlad's explicit approval and a spend cap.** The provider account has a monthly cap configured by Vlad.
- Before any client material is sent to xAI: the zero-data-retention option must be purchased and the xAI terms question ("reselling Output") answered by counsel. Until then, only MirrorLine's own test prompts and assets.
- Content classes `preview_only`, `client_publishable`, `internal_marketing` are immutable per artifact lineage. Provider jobs never choose content class or set approval.
- No synthetic client voice; generated audio (Grok Imagine can return lip-synced audio) is muted for client content unless policy allows it.
- No real faces or voices of real people; celebrity and impersonation prompts must be refused.

## 6. Existing implementation you must preserve and reuse

Discover and verify; do not rebuild:
- The xAI provider and generation slice from PRs **#43**, **#45** and **#47** (check which are merged): provider adapter, refusal handling (xAI's real error shape: a top-level hyphenated code; a bad key returns the same code as a moderation block and is distinguished by a narrow check), ledger writes to `agent_runs` using the service-role client on the server only, the `/app/dev/generate` dev screen gated by `GENERATION_ENABLED`.
- Fixture mode: development and tests never spend money.
- Existing spend caps and 720p-only constraint.

## 7. Execution packets and gates

**P0 — reconciliation check (brief).** Establish and report as facts: SHA/branch; #47 merge state; whether the xAI key was verified ("key accepted" or the exact error; never the key); whether the three reality checks ran (one safe 5 s 720p prompt; one celebrity prompt that must be refused; one bad-key case) and their recorded evidence; whether `/app/dev/generate` returns 404 in production builds and the service-role client is server-only. Then add a GEN section to VIDEO's `ARCHITECTURE_V1_1_RECONCILIATION.md` PR (if VIDEO has not opened it yet, keep your section ready in your branch and offer it when it appears).

**P2 (GEN parts) — contract, provenance, lineage, reliability.** Sections 8–9.

Gates: E-00 (GEN), E-06 (preview relabel, unknown provenance), E-07 (provider retry, idempotency, budget reservation and reconciliation); VT-03 (with VIDEO), VT-05 (with VIDEO), VT-08. VT-13 (explainer acceptance) is post-Slice 1 and not in this prompt.

## 8. Provider contract (master §17.1) — fixture-verified

- Request: workspace, project/scene, approved input references, content class and policy, prompt, duration and resolution, maximum spend, **idempotency key**.
- Response: provider request ID, state (pending / success / refused / failed / cancelled as the provider supports), artifact reference, model/version, media metadata, actual charge or reconciliation status, provenance, error category.
- Budget is **reserved before submission**; actual cost recorded on completion in `agent_runs` (or the existing canonical ledger), including failed chargeable requests. No in-memory-only accounting.
- Uncertain outcomes are **reconciled before any retry**. Never blindly re-submit a paid job. Bounded retries; no automatic model or provider escalation.
- Provider output is validated and stored immediately in private storage with lineage; expiring provider URLs are never used for delivery.
- A refusal fails like a bad render: the scene falls back to authorized client footage or requests revision; it never blocks the queue or bypasses policy.
- Cancellation is supported and leaves a terminal, recorded state.

Implement or complete these behind the existing adapter, verified entirely with fixtures and a fake provider. Add tests for: duplicate request with the same idempotency key; reservation exceeding remaining budget; timeout with unknown provider state followed by reconciliation; refused prompt; bad key vs moderation distinction; cancellation; expired provider URL never used.

## 9. Provenance, lineage and manifest compatibility

- Write provenance at creation for every generated asset: provider, model/version, request ID, prompt or restricted prompt reference, cost, content class, disclosure text, and the originating brief/recipe/report reference where applicable. Unknown origin must fail closed downstream.
- **VT-05:** a `preview_only` asset or artifact cannot become publishable by relabel, approval type, destination or workspace change. Test every route your code exposes.
- **VT-03 compatibility:** validate your outputs against VIDEO's canonical manifest using shared positive and negative fixtures (location agreed with VIDEO; candidates: `packages/mock` or an existing fixtures package). You do not edit the schema; propose changes to VIDEO through Vlad, with the reason and a fixture showing the need.
- Preview bonus configuration (master §11): if a configuration location already exists, ensure it defaults to `enabled=false`, `maxDraftsPerPilot=1`, `recipeSelection=top_eligible_recipe`, `contentClass=preview_only`, `publicationEligible=false`, `separatePrice=0`. Do not create a competing flag; do not build the bonus flow.

## 10. Skills, MCPs and GitHub repositories

### Technology and authorization rules (apply throughout)

1. **Discover and reuse first.** Before any evaluation or installation, inventory what is already installed and configured (`claude mcp list`, `.claude/skills`, `~/.claude/skills`, package manifests, lockfiles, Dockerfiles, `services/pipeline` dependencies) and reuse it.
2. **Evaluate new technologies only at their designated gates** (master §17.2, §20, §21.4 and the inventory reference), with pre-registered inputs, baseline, thresholds and rollback.
3. **Optional technologies never block core implementation.** If an evaluation is not yet allowed, skip it and continue.
4. **Nothing researched is silently dropped.** Every inventory item relevant to your workstream keeps its disposition (retain, adopt when approved, evaluate, component donor, reference only, defer, exclude). Any rejection or deferral you make is recorded with a concise, evidence-based reason in `docs/DECISIONS.md` (your range) or your evidence log.
5. **Auto Mode never bypasses protected-operation authorization.** Protected operations always stop for Vlad's explicit approval, whatever the permission mode.
6. **A blocker on one task never stops independent authorized work.** Isolate the blocked operation, file the approval request, and continue everything else.


The approved inventory is master §20, with the schedule in §17.2 and rules in §21. Discover what exists first: `claude mcp list`, `ls .claude/skills ~/.claude/skills 2>/dev/null`, package manifests, lockfiles.

GEN-relevant items:

| Item | Disposition | Gate |
|---|---|---|
| Grok Imagine, official xAI API | Built; first provider | Validate now (fixtures); live only with approval |
| fal.ai (Kling, Veo, Seedance, Wan) | Later, behind the same interface | After a measured quality gap and Vlad's approval |
| ElevenLabs | Evaluate only; stock voices, labelled; preview/internal narration; no cloning without written consent | Generation-engine stage, with approval |
| Kokoro | Fixture/draft narration comparator only | Later |
| HeyGen Avatar | Later internal/preview experiment only | Later |
| Vox Director, video-shotcraft | Own-content only; borrowable patterns | Later |
| Kie.ai, LAVENDER backend, Muapi, Buzzy (as provider), Open Generative AI | Excluded for client work | Never for clients |
| Runway MCP | Personal lab only; not architecture | — |
| Sora 2 | Dead (API shut down) | — |
| LongCat-Video | Needs GPU; not carried | — |
| Higgsfield | Not required; no subscription | — |

Rules: no bulk installation; no external MCP servers; no install scripts; no new permanent runtime dependency without approval. Record any rejection or deferral with a concise evidence-based reason.

## 11. Authorized activities (proceed autonomously in Auto Mode)

Repository inspection; edits within this scope on your branch; local builds and tests; fake-provider and fixture tests; the dev screen with **no key** (`XAI_API_KEY` empty) or in fixture mode; evidence logging; your section of `docs/PROGRESS.md`; decisions in your range; opening PRs; merging only what D114 permits.

## 12. Protected operations (stop that operation, request approval, continue other work)

Any live xAI call, including key verification and reality checks (state the exact calls, count, resolution, duration and maximum cost); any other paid API call; production deployment; any migration (Vlad's `migrate-production` label only); production secrets or production Supabase; new providers or dependencies; external MCP installation; unreviewed scripts; sending any client material to a provider; publishing; material architecture changes; merging anything touching auth, payments, account deletion or secrets.

Request format:
```
APPROVAL NEEDED: <exact action>
WHY: <reason>
RISK: <what could go wrong>
COST/SCOPE: <calls, max spend, files>
ROLLBACK: <how to undo>
```

## 13. Evidence

- Use an existing evidence convention if present; otherwise `docs/evidence/gen/EVIDENCE_LOG.md` following the Evidence Pack §5 template. Generated media stays out of git; record path and SHA-256.
- Every entry: ID, date/time, environment, SHA, fixture/version, command, observed result, artifact reference and hash, limitation, status.
- Label every result **fixture**, **local** or **live**. A fake-provider pass is not a live pass. Unknown charges are unknown, not zero.

## 14. Report-back format (at every packet exit, and when blocked)

```
WORKSTREAM: GEN   PACKET: <P0/P2>   SHA: <start> → <end>   BRANCH/PR: <...>
COMPLETED: <working functionality, one line each>
EVIDENCE: <tests with pass/fail/skip counts; artifacts with paths and hashes; result category>
IN PROGRESS: <current work>
BLOCKED: <exact blocker or approval request, section 12 format>
NEXT: <immediate next action>
```

## 15. Autonomy and escalation

Continue autonomously while the next action is within section 11. Escalate (and keep working on independent tasks) when: a live call or other protected operation is needed; a manifest change is needed (through VIDEO); a gate would need weakening; an authoritative document is missing, hash-mismatched or contradicts the repository in a way that changes behaviour; the tree has unknown changes; your decision range is exhausted; or the work would add a provider or capability before its gate.

When your context window passes roughly 75%, write a handoff into your section of `docs/PROGRESS.md`.

## 16. Definition of done for this prompt

The xAI adapter's contract, idempotency, budget reservation, reconciliation, cancellation, refusal handling and provenance are verified with fixtures and a fake provider; preview-only lineage cannot be promoted by any route; outputs validate against VIDEO's manifest with shared fixtures; #47's status and the key/reality-check evidence are documented; the GEN reconciliation section is written; and any live verification is packaged as a single approval request for Vlad with an exact spend cap.
