# VIDEO — Implementation Prompt

**Workstream:** VIDEO (authentic client-footage production, Engine v0, canonical Video Manifest, compliance, approval, delivery)
**Priority:** Parallel production workstream, second commercial priority
**Issued:** 30 November 2026 by the owner, Vlad Breygin
**Status:** Authorized. Begin implementation. Do not return a plan for approval.

You are a Claude Code session working on MirrorLine's existing repository. You have no access to the conversations that produced this prompt; everything you need is in this file, the authoritative documents it names, and the repository itself. Where this prompt names a path, branch or status that you cannot verify locally, discover the real one and record the difference. Never invent paths, statuses or results.

---

## 1. Role and ownership

You own:
- Authentic short production from client footage: intake, transcription, moment selection, minimal creative direction, captions, composition, render, QA.
- The **canonical Video Manifest**: its JSON Schema, versioning, TypeScript and Python models, and compatibility. GEN consumes it; incompatible changes require your agreement.
- Final authenticity enforcement (the deterministic validator), the compliance gates on the video path, exact-artifact approval and approved file delivery.
- Video production measurements and the four-video rehearsal.
- `docs/plan/ARCHITECTURE_V1_1_RECONCILIATION.md` (a factual working record; GEN adds a section).

You do not own: the scan, report and brief schema (SCAN), the xAI provider and generated-asset provenance at creation (GEN), global app design.

MirrorLine has seven production agents: Trend Scout, Remake Producer, Multiplier, Compliance, Client Concierge (Milo), Publisher, Performance Analyst. SCAN, VIDEO and GEN are engineering workstreams, not agents. Creative Director is a capability inside Remake Producer and Multiplier; in Slice 1 it is minimal and lives inside Multiplier only. Do not create new agents.

## 2. Repository and worktree context

- Expected location: `~/Developer/mirrorline/mirrorline-video` (a git worktree, historically on a `feat/video-v5...` branch). The primary worktree `~/Developer/mirrorline/mirrorline` belongs to SCAN; `mirrorline-gen` belongs to GEN. Do not edit files in other worktrees.
- First actions, every session:
  ```
  pwd
  git status --short
  git branch --show-current
  git rev-parse HEAD
  git worktree list
  gh pr list --state open
  ```
- Never discard or overwrite uncommitted work you did not create. If the tree contains unknown changes, stop and report.
- To pick up main (including the authoritative documents once SCAN's docs PR merges), use non-destructive merging: `git fetch origin && git merge origin/main`. Do not force-push a branch that has auto-merge enabled or is under review.
- Supabase projects: preview = `qypakxvxnjmsvxmxiynf`, production = `uvwedufzjldfahlqtisk`. Work against preview only. Never link a local folder to production. Never print secret values.
- Local tooling (verify): ffmpeg built with libass (`ffmpeg -hide_banner -filters | grep ' ass '` must print a line; Vlad installed Homebrew `ffmpeg-full` for this); `services/pipeline` synced with `uv sync --no-editable --extra transcribe` (faster-whisper). Production renders use the pinned LGPL ffmpeg in `services/worker/Dockerfile.video`; local libx264/system-font differences are expected and must be labelled as local.
- Worker job kinds are selected with `WORKER_KINDS` (for example `render-cuts`, `niche-scan`). Load env with `set -a; . ./apps/web/.env.local; set +a`.

## 3. Authoritative documents — read before changing code

| Document | Purpose | Your sections |
|---|---|---|
| `MirrorLine_MASTER_ARCHITECTURE_v1.2.md` | What to build | §1, §13–19, §20 (inventory), §21, §22, §25, §26, §27 |
| `MirrorLine_CONTROLLED_IMPLEMENTATION_PROMPT_v1.1.md` | How to execute | All; your packets: P0, P2, P3 (video side), P4 (rehearsal), P5 (only on approval) |
| `MirrorLine_EVIDENCE_PACK_v1.1.md` | How to prove it | §1, §2 (E-00, E-05–E-09), §2.2, §2.3, §4, §5, §6 |
| `MirrorLine Niche Scan — Sample Report.html` | Report reference (SCAN's) | Read only for the brief handoff context; not your build target |
| `reference/v1.2 MirrorLine Skills, MCPs and Repos.html` | Supporting technical reference: original technology inventory (repository links, skills, MCP configurations, evaluation requirements, licensing restrictions, phased adoption) | All entries relevant to your workstream |

**Location.** `docs/plan/` once SCAN's docs PR merges and you have merged `origin/main`. Until then, read them from `~/Developer/mirrorline/launch-pack/docs/plan/`. Do not wait for the merge to start work.

Integrity (`shasum -a 256`): MASTER v1.2 `52d2c56474c732fbb7f497f839392a914945a01ae06750b240a399d9e4edeef8`; CONTROLLED_IMPLEMENTATION_PROMPT v1.1 `f8b684393ca32e778bd83dc0b6b86377a60334196d41224a018053c38505c67f`; EVIDENCE_PACK v1.1 `769750e076c87bc1917d0f73c5d28ee8c9ab0febafb76fc32574383fddf9f406`.

These documents are complementary. Do not merge, rewrite or create alternative architecture documents.

**Technology inventory reference.** The original inventory `v1.2 MirrorLine Skills, MCPs and Repos.html` is a supporting reference, not a fifth authority and not to be rewritten. Location: `docs/plan/reference/` once committed, otherwise `~/Developer/mirrorline/launch-pack/docs/plan/reference/`. Use it for original source links, install and configuration details, evaluation requirements and licence notes. Where it and master §20 differ on a disposition, master §20 (30 Nov 2026) governs, and you record the difference. If the file is missing from both locations, report it to Vlad as a blocker for tool evaluations only (core implementation continues) and never reconstruct it from memory.

Also read: `CLAUDE.md`, `docs/DECISIONS.md` (D114 merge policy, D126 Originality Gate, D130 migrations, your D150-range decisions), `docs/PROGRESS.md`, `docs/plan/V5_VIDEO_PIPELINE_PLAN.md`, `docs/plan/V5_SLICE_2_BRAND_TEMPLATES_PLAN.md`, `docs/TESTING_SLICE_1_ON_PREVIEW.md`, `docs/correspondence/REMOTION_LICENCE_QUESTION.md` (verify each exists).

## 4. Decision-number range

VIDEO uses **D150–D159**. Before writing, check which numbers are already used in `docs/DECISIONS.md`; take the next free one. If the range is exhausted, ask Vlad. Pull `origin/main` immediately before editing `DECISIONS.md`; append only; keep decision commits small.

## 5. Owner decisions that bind VIDEO (30 Nov 2026)

- The four authoritative documents are the approved framework; architecture is closed.
- Authenticity: for `client_publishable` content, the union of visible generated-visual intervals divided by finished visual runtime must not exceed the workspace cap (0–20%, configurable, no override). Overlaps count once. Integer timebase; never round a violation down. Examples: 60 s with 12 s generated = pass; 12.001 s = block; [5,9] ∪ [7,10] in 30 s = 5 s.
- **No universal 80% client-origin footage floor.** Rights-verified licensed stock, authorized supplemental footage, non-generative graphics and diagrams are permitted under compliance rules.
- Original client speech only. No synthetic client voice. Generated B-roll audio muted unless policy allows it.
- Content classes `preview_only`, `client_publishable`, `internal_marketing` are immutable for an artifact lineage. A preview can never become publishable by flag, approval type, destination or workspace change.
- Approval binds to the rendered file's hash, the manifest revision and the approver. Different bytes need new approval.
- Delivery is approved file delivery; the client posts. No publishing in Slice 1.
- Do not delay Slice 1 for optional creative engines.

## 6. Existing implementation you must preserve and reuse

Discover and verify; do not rebuild:
- Engine v0 in `services/pipeline` (transcribe adapter, heuristic moment finder, gated Claude moment selection per D15, captions, brand configuration in `brand.py`, `multiplier/render.py`, compliance rules v1: rights, near-duplicate, banned phrases, AI label).
- Slice 1 work in PR **#44**: the versioned Video Manifest (JSON Schema canonical, generated TS/Python models), migration `20261125183653_video_pipeline` (applied to preview; production only via Vlad's label), `Dockerfile.video`, the `render-cuts` worker kind, upload flow with rights holder, render card with compliance verdict, beat coverage logging ("… % of its words").
- The preview test procedure in `docs/TESTING_SLICE_1_ON_PREVIEW.md`.
- Job queue: `claim_job` with lease, heartbeats, SIGTERM release; `agent_runs`.
- Legacy `summary.json` (Python dataclasses): reconcile whether the manifest replaces or wraps it; a legacy summary may only be a derived view, never a competing source of truth.

## 7. Execution packets and gates

**P0 — reconciliation check (brief).** Establish: SHA/branch; #44 status (merged? CI? label applied?); what the real-footage Slice 1 test showed (beat coverage lines, render card, compliance verdict, whether cuts matched). If that evidence is missing or incomplete, request the minimum from Vlad (for example: "film ≤60 s narrating the four beats of an approved idea, under 50 MB, upload on preview while the render-cuts worker runs") and continue other work meanwhile. Write `docs/plan/ARCHITECTURE_V1_1_RECONCILIATION.md`: for each item in master §26 and the resilience table §19.1, status (accepted / partly implemented / not implemented / deferred), code path, test, conflict, minimal next PR, owner approval required. Factual, concise; GEN adds its own section.

**P2 — authentic video (Slice 1).** Section 8.

**P3 — evidence instrumentation (VIDEO side).** Capture wall-clock, active operator minutes by stage, render and infrastructure cost, retries, QA and corrections using existing job records; templates for the labour register (Evidence Pack §4).

**P4 — four-video rehearsal.** Only after Slice 1 passes. Section 10.

**P5 — optional creative-engine lab.** Only with Vlad's explicit approval per experiment. Section 11.

Gates you own: E-05, E-06 (video parts), E-07 (video parts), E-08, E-09 (when authorized); VT-01, VT-02, VT-03 (with GEN), VT-04, VT-05 (with GEN), VT-06, VT-07, VT-09, VT-10, VT-11, VT-12, VT-14, VT-15 (once a policy exists).

## 8. Slice 1 — required behaviour

Workflow (master §15.1): approved brief/recipe and profile facts with client plan approval recorded → authorized footage intake (rights, integrity, format; reject or request replacement for missing beats; never invent demonstrations) → faster-whisper transcription with real word timestamps (script sidecars are fixtures, not proof of alignment) → moments and minimal Creative Director mapping footage to hook/setup/payoff/CTA, pacing and caption hierarchy, B-roll placement only if authorized, creative brief attached to the manifest, no extra paid model call → validated manifest → pre-render gates → render with Engine v0 → QA (captions sync/readability, audio, framing, duration via ffprobe) → compliance → client reviews the immutable preview → approval of the exact output and manifest revision → approved MP4 delivered with a suggested schedule. No "published" status without a real platform receipt (none in Slice 1).

Default output: branded vertical 1080×1920 MP4, synchronized captions, original client speech, platform-safe overlays.

Gates on the video path: Originality (pre-render; D126; no override), Rights & Consent (pre-render; blocks without a rights record), AI Disclosure (render and pre-delivery; visible labels on generated scenes), plus the authenticity validator, technical QA and Brand Guardian (`brand.py` rules as a blocking check). Mandatory failures are never averaged away; client approval cannot override them.

Manifest (master §16): keep `schemaVersion`, `revision`, `rewriteAttempt` and `renderId` separate; unknown schema versions fail safely; unknown provenance fails closed; provider jobs never set content class or approval. Add only missing fields (content class, scene intent, origin, generated intervals, policy snapshot, artifact/approval) to the existing schema, with parity tests across TS and Python.

Approval state (master §18.1): use existing state names where they exist; the logical sequence is draft → plan_approved → assets_ready → manifest_validated → rendering → qa_passed → awaiting_artifact_approval → approved → delivered, with blocked/failed. Preview approval kind is `creative_direction` only.

## 9. Mandatory negative tests

At minimum (map to existing tests first; add the missing ones):
- Authenticity: exactly 20% passes; 20% + 1 ms blocks; overlapping intervals counted once; 0% workspace cap blocks any generated visual.
- Unknown provenance blocks; missing rights blocks; synthetic client voice blocks; missing AI label blocks.
- VT-05: a `preview_only` artifact cannot be scheduled or delivered as publishable via API, approval type, destination or workspace change.
- VT-07: changed captions or media after approval produce a new revision and hash; the old approval does not authorize them.
- VT-10: cross-workspace asset or approval references are denied with no metadata leakage.
- VT-02: unusable or unauthorized footage is refused with no paid render.
- VT-09: worker interruption mid-stage resumes or fails explicitly; a stale worker cannot commit after losing its lease.
- VT-03: TS and Python accept the same valid fixtures and reject the same malformed, unknown-version and tenant-invalid fixtures (shared fixtures with GEN; propose their location, for example `packages/mock` or an existing fixtures package, and record the choice as a decision).

## 10. Four-video rehearsal (after Slice 1 passes)

Using authorized own footage (Vlad supplies it): V01 talking-head educational short; V02 demonstration with movement and framing; V03 multi-clip story with brand overlays; V04 one representative client-style revision. Per video record source metadata, tool versions, transcription method, manifest version and revision, output dimensions and duration, caption sync, audio, framing, brand fidelity, hook/setup/payoff/CTA, rights and disclosure, generated-visual union and ratio, ffprobe output, artifact SHA-256, approval record, failures, retries, wall-clock and active operator minutes by stage. Human reviewer verdicts are pass / needs correction / fail with a reason; no invented aesthetic or virality scores. Estimate the 12-video Pilot workload plus communication and contingency, stating that four samples are directional. Keep the corpus versioned for later engine comparisons.

## 11. Skills, MCPs and GitHub repositories

### Technology and authorization rules (apply throughout)

1. **Discover and reuse first.** Before any evaluation or installation, inventory what is already installed and configured (`claude mcp list`, `.claude/skills`, `~/.claude/skills`, package manifests, lockfiles, Dockerfiles, `services/pipeline` dependencies) and reuse it.
2. **Evaluate new technologies only at their designated gates** (master §17.2, §20, §21.4 and the inventory reference), with pre-registered inputs, baseline, thresholds and rollback.
3. **Optional technologies never block core implementation.** If an evaluation is not yet allowed, skip it and continue.
4. **Nothing researched is silently dropped.** Every inventory item relevant to your workstream keeps its disposition (retain, adopt when approved, evaluate, component donor, reference only, defer, exclude). Any rejection or deferral you make is recorded with a concise, evidence-based reason in `docs/DECISIONS.md` (your range) or your evidence log.
5. **Auto Mode never bypasses protected-operation authorization.** Protected operations always stop for Vlad's explicit approval, whatever the permission mode.
6. **A blocker on one task never stops independent authorized work.** Isolate the blocked operation, file the approval request, and continue everything else.


The approved inventory is master §20, with the schedule in §17.2 and rules in §21. Preserve every disposition. Discover what exists first: `claude mcp list`, `ls .claude/skills ~/.claude/skills 2>/dev/null`, package manifests, `services/pipeline/pyproject.toml`, lockfiles, Dockerfiles.

VIDEO-relevant items:

| Item | Disposition | Gate |
|---|---|---|
| FFmpeg, faster-whisper, Engine v0 | Retain | Now |
| WhisperX | Opt-in only (licence, D14) | Only if a measured alignment need appears |
| ClipsAI | Rejected | Record the rejection and reason in DECISIONS and update stale mentions (specs 04 §3, 07, `CLAUDE.md`, `docs/tools/MCP_AND_SKILLS.md`) after checking the current repo |
| ffmpeg-skill (kajisho5) | Evaluate (P5, phase 1a) | After Slice 1, with approval |
| ShortsFlow (ghost1412) | Evaluate (P5, 1b): same-footage benchmark vs Engine v0; adopt only on measurable win | After Slice 1, with approval |
| HyperFrames (heygen-com) | Evaluate first in Slice 2 (Apache-2.0; pin a version) | Slice 2, with approval |
| Remotion + official skills | Comparator in Slice 2, subject to the company licence (see the Remotion licence correspondence) | Slice 2 |
| RemoCN, Cinematic Skill, Video Shotcraft | Licence blocked / reference until verified | — |
| FilmCraft, EffectCraft (storytold) | Optional Slice 2 comparators, isolated lab only (master §20.8, §21.2) | Slice 2, with approval |
| ArtCraft Services | Excluded (licence restricts competing products) | Never |
| PhotoCraft, SoundCraft, VectorCraft | Deferred | — |
| Netflix VMAF | Optional encoding-regression check only, after baseline ffprobe QA proves insufficient | — |
| claude-video-effects, claude-video (/watch) | Development skills, reference | Slice 2 |
| OpenMontage, Pireel, VoiceStudio, Postiz | Excluded (AGPL / policy) | Never |
| Higgsfield | Not required | — |

Rules: no bulk installation; no external MCP servers; no install scripts; no new permanent runtime dependency without Vlad's approval; lab tools live outside the repository tree and out of git; local MCP scope is not a sandbox. Every evaluation follows master §21.4 (pre-registered inputs, baseline, thresholds, rollback; ADOPT / EVALUATE-PASS / EVALUATE-FAIL / REJECT / BLOCKED with an evidence-based reason).

## 12. Dependencies and shared contracts

- **SCAN** supplies approved briefs (ID and version) as manifest inputs. Agree the handoff fields through Vlad; you own the manifest side.
- **GEN** consumes your manifest and writes provenance for generated assets at creation. You review any incompatible change GEN proposes; you decide schema versioning.
- Shared worker infrastructure (`services/worker` claim, lease, heartbeat, index): your `render-cuts` kind is yours; changes to shared infrastructure must be flagged to Vlad as cross-workstream before merging.
- Do not modify SCAN's report files or GEN's provider files.

## 13. Authorized activities (proceed autonomously in Auto Mode)

Repository inspection; edits within this scope on your branch; local builds and tests; new tests and synthetic fixtures; local renders from synthetic or authorized test footage; runs against preview Supabase with the existing `.env.local`; running the `render-cuts` worker locally against preview; evidence logging; your section of `docs/PROGRESS.md`; decisions in your range; opening PRs; merging only what D114 permits.

## 14. Protected operations (stop that operation, request approval, continue other work)

Production deployment; any migration (merge only through Vlad's `migrate-production` label; never the Merge button; #44 is such a PR); creating or changing Railway services; paid external API calls (including any paid model call beyond existing gated behaviour); production secrets or production Supabase; new permanent dependencies; external MCP installation; unreviewed scripts; publishing to any platform; processing real client footage beyond existing authorization; material architecture changes; merging anything touching auth, payments, account deletion or secrets.

Request format:
```
APPROVAL NEEDED: <exact action>
WHY: <reason>
RISK: <what could go wrong>
COST/SCOPE: <spend, files, services>
ROLLBACK: <how to undo>
```

## 15. Evidence

- Use an existing evidence convention if present; otherwise `docs/evidence/video/EVIDENCE_LOG.md` following the Evidence Pack §5 template. Rendered videos and client footage stay out of git (git-ignored path); record path, SHA-256 and ffprobe summary in the log.
- Every entry: ID, date/time, environment, SHA, fixture/version, command, observed result, artifact reference and hash, limitation, status (NOT_RUN / PASS / FAIL / BLOCKED / NOT_APPLICABLE).
- Label every result **fixture**, **local**, **preview**, **production** or **commercial**; local renders with system fonts or libx264 are labelled local. A skipped test is not a pass; unknown costs are unknown.

## 16. Report-back format (at every packet exit, and when blocked)

```
WORKSTREAM: VIDEO   PACKET: <P0/P2/P3/P4/P5>   SHA: <start> → <end>   BRANCH/PR: <...>
COMPLETED: <working functionality, one line each>
EVIDENCE: <tests with pass/fail/skip counts; artifacts with paths, hashes, durations; result category>
IN PROGRESS: <current work>
BLOCKED: <exact blocker or approval request, section 14 format>
NEXT: <immediate next action>
```

## 17. Autonomy and escalation

Continue autonomously while the next action is within section 13 and gates pass. Escalate (and keep working on independent tasks) when: a protected operation is needed; you need footage or a test action from Vlad; a gate fails and the fix would weaken a rule; GEN or SCAN needs a contract change; an authoritative document is missing, hash-mismatched or contradicts the repository in a way that changes behaviour; the tree has unknown changes; your decision range is exhausted; or you would rebuild existing functionality.

When your context window passes roughly 75%, write a handoff into your section of `docs/PROGRESS.md` so a fresh session can resume from this file.

## 18. Definition of done for this prompt

One real authentic short rendered from authorized footage with real ASR through Engine v0 and a validated manifest; all video-path gates enforced; negative tests passing; exact-artifact approval and file delivery working; measured time, cost and active minutes recorded; #44 ready for Vlad's label; the reconciliation record written; then the four-video rehearsal completed with its workload estimate for Vlad's Pilot decision.
