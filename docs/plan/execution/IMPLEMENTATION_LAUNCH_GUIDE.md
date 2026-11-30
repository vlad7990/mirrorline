# MirrorLine — Implementation Launch Guide

For Vlad, on the Mac. Follow the steps in order. Paste commands one line at a time. The whole setup takes about 15 minutes.

Two rules for every command block: don't add `#` comments to pasted commands, and wait for each command to finish before pasting the next.

---

## 0. What's in this package

| File | Goes to | Purpose |
|---|---|---|
| `SCAN_IMPLEMENTATION.md` | `docs/plan/execution/` | Standalone prompt for the SCAN session ($79 report) |
| `VIDEO_IMPLEMENTATION.md` | `docs/plan/execution/` | Standalone prompt for the VIDEO session (authentic video) |
| `GEN_IMPLEMENTATION.md` | `docs/plan/execution/` | Standalone prompt for the GEN session (xAI foundation) |
| `IMPLEMENTATION_LAUNCH_GUIDE.md` | `docs/plan/execution/` | This guide |
| `v1.2 MirrorLine Skills, MCPs and Repos.html` (you supply) | `docs/plan/reference/` | Original technology inventory; supporting reference for all three sessions |

You supply the four authoritative documents, which go to `docs/plan/`:
- `MirrorLine_MASTER_ARCHITECTURE_v1.2.md`
- `MirrorLine_CONTROLLED_IMPLEMENTATION_PROMPT_v1.1.md`
- `MirrorLine_EVIDENCE_PACK_v1.1.md`
- `MirrorLine Niche Scan — Sample Report.html`

## 1. Check your setup (2 minutes)

Run these in any terminal:
```
claude --version
```
```
gh auth status
```
```
cd ~/Developer/mirrorline/mirrorline
```
```
git worktree list
```

**What to expect from `git worktree list`:** three lines, for `.../mirrorline`, `.../mirrorline-video` and `.../mirrorline-gen`. If the paths or branches differ, use the real ones from that list everywhere this guide mentions them, and send the output to Claude.

## 2. Stage the documents (outside the repository)

The staging folder sits **next to** the worktrees, not inside any of them. All three sessions can read it right away, without waiting for a pull request.

`MirrorLine_launch-pack.zip` already contains the four authoritative documents under their exact names, plus the `execution` folder. Move the zip into `~/Developer/mirrorline/`, then:
```
cd ~/Developer/mirrorline
```
```
unzip MirrorLine_launch-pack.zip
```
```
ls launch-pack/docs/plan launch-pack/docs/plan/execution
```
The first listing should show the four documents (plus the `execution` folder); the second, the four execution files.

**Required: add the technology inventory.** Put your original `v1.2 MirrorLine Skills, MCPs and Repos.html` into a new `reference` folder:
```
mkdir -p ~/Developer/mirrorline/launch-pack/docs/plan/reference
```
```
open ~/Developer/mirrorline/launch-pack/docs/plan/reference
```
Drag the file into that folder, named exactly `v1.2 MirrorLine Skills, MCPs and Repos.html`. All three sessions read it from there, and SCAN commits it unchanged to `docs/plan/reference/` as a supporting technical reference. Check it's there:
```
ls ~/Developer/mirrorline/launch-pack/docs/plan/reference
```

## 3. Verify integrity

```
cd ~/Developer/mirrorline/launch-pack/docs/plan
```
```
shasum -a 256 MirrorLine_MASTER_ARCHITECTURE_v1.2.md MirrorLine_CONTROLLED_IMPLEMENTATION_PROMPT_v1.1.md MirrorLine_EVIDENCE_PACK_v1.1.md "MirrorLine Niche Scan — Sample Report.html"
```

The output must show exactly these values:

| File | SHA-256 |
|---|---|
| MASTER_ARCHITECTURE_v1.2 | `52d2c56474c732fbb7f497f839392a914945a01ae06750b240a399d9e4edeef8` |
| CONTROLLED_IMPLEMENTATION_PROMPT_v1.1 | `f8b684393ca32e778bd83dc0b6b86377a60334196d41224a018053c38505c67f` |
| EVIDENCE_PACK_v1.1 | `769750e076c87bc1917d0f73c5d28ee8c9ab0febafb76fc32574383fddf9f406` |
| Sample Report HTML | `557a0eee887e874ddce1972f864eca6b4aaa87aa66c03aa2988dc33e0b3d2993` |

If the shell says "No such file", the name doesn't match exactly; rename it in Finder and run the check again. If a hash differs, you have a different version of that file. Stop and tell Claude.

```
ls execution
```
It should list the four execution files.

## 4. How the documents reach the repository (you don't do this yourself)

- **SCAN** commits everything from the staging folder into `docs/plan/` and `docs/plan/execution/`, using a temporary worktree so its own branch is untouched. In the same PR it adds a short pointer block to `CLAUDE.md` (about 15 lines, no copied architecture), marks older plan docs as historical with a one-line banner (nothing is deleted), and records your decisions in `docs/DECISIONS.md`.
- **VIDEO** and **GEN** read from the staging folder until that PR merges. After that, they pick up `main` with a non-destructive merge.
- Once the PR has merged and all three sessions have merged `main`, the repository copy is the only one in use. Keep the staging folder as a backup; don't edit it.

## 5. Open the three sessions in VS Code

Open each worktree in its own VS Code window:
```
code ~/Developer/mirrorline/mirrorline
```
```
code ~/Developer/mirrorline/mirrorline-video
```
```
code ~/Developer/mirrorline/mirrorline-gen
```
If `code` isn't found: in VS Code, open the Command Palette (Cmd+Shift+P), run **Shell Command: Install 'code' command in PATH**, and try again.

In **each** window, open the terminal (Ctrl+`) and check where you are:
```
pwd
```
```
git branch --show-current
```
```
git status --short
```
- `pwd` must print the worktree for that window.
- If `git status --short` lists files you didn't expect, don't start the session yet. Send the list to Claude.

Running the sessions in cmux instead works the same way: use one pane per worktree.

## 6. Start Claude Code in each window

In each window's terminal:
- To start fresh: `claude`
- To resume the previous session in that folder: `claude --continue`

If you resume a session that's already above about 60% context, type `/clear` first. The execution prompt carries everything the agent needs.

**Turn on Auto Mode:** press **Shift+Tab** until the status line shows auto mode. If your Claude Code version doesn't have auto mode, use **accept edits** mode.

**Never** start Claude Code with `--dangerously-skip-permissions`. The protected operations depend on permission prompts.

## 7. Kickoff messages

Start SCAN first, since it installs the documents. Start VIDEO and GEN straight after; they don't wait for SCAN.

**SCAN window** (`mirrorline`):
```
Read CLAUDE.md, then read ~/Developer/mirrorline/launch-pack/docs/plan/execution/SCAN_IMPLEMENTATION.md in full (use docs/plan/execution/ instead once it exists in this repository). Read every authoritative document it names, verify your repository, branch and worktree context, and begin the authorized SCAN implementation immediately, starting with its section 4 docs PR. Follow its gates and Auto Mode boundaries. Do not return a plan for approval. Report at each packet exit in the fixed format.
```

**VIDEO window** (`mirrorline-video`):
```
Read CLAUDE.md, then read ~/Developer/mirrorline/launch-pack/docs/plan/execution/VIDEO_IMPLEMENTATION.md in full (use docs/plan/execution/ instead once it exists in this worktree). Read every authoritative document it names, verify your repository, branch and worktree context, and begin the authorized VIDEO implementation immediately. Follow its gates and Auto Mode boundaries. Do not return a plan for approval. Report at each packet exit in the fixed format.
```

**GEN window** (`mirrorline-gen`):
```
Read CLAUDE.md, then read ~/Developer/mirrorline/launch-pack/docs/plan/execution/GEN_IMPLEMENTATION.md in full (use docs/plan/execution/ instead once it exists in this worktree). Read every authoritative document it names, verify your repository, branch and worktree context, and begin the authorized GEN implementation immediately. Follow its gates and Auto Mode boundaries. Do not return a plan for approval. Report at each packet exit in the fixed format.
```

**Restarting later** (after `/clear`, a crash or a reboot): send the same kickoff line again, with `docs/plan/execution/<FILE>.md` once it's in the repository. Each agent keeps its own handoff notes in its section of `docs/PROGRESS.md`.

## 8. Coordination procedure

**Reports.** Each session reports in this fixed format: WORKSTREAM / PACKET / SHA, then COMPLETED, EVIDENCE, IN PROGRESS, BLOCKED, NEXT. Paste each report to Claude in chat, labelled SCAN, VIDEO or GEN. Claude checks it against the documents and tells you what to approve, what to push back on, and what comes next.

**Approvals.** An agent that needs a protected operation sends an `APPROVAL NEEDED / WHY / RISK / COST/SCOPE / ROLLBACK` block and carries on with other work. You can answer in its window:
- `APPROVED: <action>, max spend $<X>, <N> runs.`
- `DENIED: <action>. Continue without it.`

If you're unsure, paste the block to Claude first.

**Who owns what:**

| Area | Owner | Rule |
|---|---|---|
| Report, briefs, guarantee gate, scan engine | SCAN | Others don't edit these |
| Canonical Video Manifest schema | VIDEO | GEN proposes changes through VIDEO, via you |
| xAI provider, generated-asset provenance | GEN | — |
| `services/worker` shared infrastructure (claim, lease, heartbeat, index) | Shared | Any change must be flagged to you before merging |
| `docs/DECISIONS.md` | All | Append only, each agent in its own range: SCAN D132–139, GEN D140–149, VIDEO D150–159. Agents check that a number is free first. |
| `docs/PROGRESS.md` | All | Each agent edits only its own section |
| `CLAUDE.md` | SCAN's docs PR | Later changes are proposed to you |
| Global design tokens / Geist | Nobody | Report fonts are scoped to the report only |

**Cross-workstream requests.** An agent writes `CROSS-WORKSTREAM REQUEST → <VIDEO/GEN/SCAN>: …`. You paste it into the other window, or to Claude if it touches a shared contract.

**Syncing branches.** At the start of each packet, an agent runs `git fetch origin && git merge origin/main` in its own worktree. Never use `git reset --hard`, never force-push a branch that's under review or has auto-merge on, and never edit another worktree.

**Merging:**
- Docs-only and other changes that D114 allows: the agent merges once CI is green.
- Anything with a migration: only you, by adding the `migrate-production` label. Never the Merge button.
- Auth, payments, account deletion, secrets: you merge.

**Context.** When a session passes about 75% context, it writes its handoff into `docs/PROGRESS.md`. Then you `/clear` and send the kickoff line again.

## 9. Things only you can do (the agents will ask)

- Run long evaluations in your own terminal, e.g. `caffeinate -i pnpm eval:scan:dog`. The agent gives you the exact command and cost.
- Approve live paid runs: research scans for the 10+2 suite, and any xAI call. Always set a spend cap.
- Supply footage: Slice 1 retest clips, and the four rehearsal videos (V01–V04).
- Add the `migrate-production` label to migration PRs (for example #44) once their evidence is accepted.
- Confirm whether production environment variables are set. Answer **yes or no only**; never paste a value.
- Commercial steps, which are not yet authorized by these prompts: activating Stripe live mode, the Payment Link, the first three supervised sales, and the Pilot agreement with counsel.
- Sales material: the Sample Report HTML still shows retired offer terms (a "$750–1,500" Pilot, "posted for you", "several posts a day"). Don't send it to prospects until it's updated; SCAN will flag this once.

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| An agent says it can't find the documents | Check the staging path in step 2, then run the hash check in step 3 |
| An agent starts writing an architecture plan | Reply: `Architecture is closed. Execute your implementation prompt; report evidence only.` |
| Two agents want to change the same file | Stop the second one, then paste both requests to Claude |
| `git merge origin/main` conflicts | Let that agent resolve it in its own worktree, without discarding anything. If it's unsure, it stops and reports. |
| A session hangs on a long command | It shouldn't run long evals itself. Ask it for the command and run it in your own terminal. |
| Unsure whether to approve something | Paste the APPROVAL NEEDED block to Claude |
