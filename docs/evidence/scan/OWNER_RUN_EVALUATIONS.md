# Owner-run evaluations — commands, costs, acceptance criteria

**For Vlad.** The evaluations Claude Code cannot run, each with the exact
command, what it costs, what result clears the gate, and where the summary
goes. Claude Code environments kill long processes, which is why these live in
your terminal (`SCAN_IMPLEMENTATION.md` §7).

**Everything here runs against preview. Never production.** Preview is
`qypakxvxnjmsvxmxiynf`; production is `uvwedufzjldfahlqtisk` and is not a
target for any evaluation.

> ## ⚠ The preview target is **not** independently verified. Read before any run.
>
> The directive of 30 November 2026 §12 says to verify the preview project
> independently rather than trust a ref copied from a previous session.
> **I tried, and could not.** Recorded here as a negative result rather than
> left as an assumption:
>
> | Checked | Result |
> |---|---|
> | Supabase projects visible to the connected account | `ywwadtpfwfyjzkhaimif`, `wqqfpyntdmhsiizttpti` (drinkcard), `hvxvwjamaoicqdygznsn` (spik-ai), `xipyqnltkbtywxqyxupf` (Mandate), `jiqkfqcanjpvqwumutbl` (stratum-alpha) — all in org `bfomdugfdcxxcneocihl` |
> | `qypakxvxnjmsvxmxiynf` (claimed preview) | **not in that list** |
> | `uvwedufzjldfahlqtisk` (claimed production) | **not in that list** |
> | Where both refs actually come from | `docs/PROGRESS.md` §"Supabase projects" — prose written in an earlier session, not a live read |
>
> The likeliest explanation is benign: the Mirrorline projects sit in an
> organisation this connection cannot see, and `mirrorline-preview` /
> `mirrorline-production` are simply elsewhere. **But "likeliest" is not
> verification, and the one thing §12 forbids is assuming an environment is
> safe because a name looks right.**
>
> **Vlad: before approving anything that writes to a database, confirm from the
> Supabase dashboard that `qypakxvxnjmsvxmxiynf` is the preview project.** One
> glance settles it.
>
> **✅ RESOLVED 30 November 2026 by the owner.** Vlad verified in the Supabase
> dashboard: organization **Mirrorline (Pro)**, project **`mirrorline-preview`**,
> ref **`qypakxvxnjmsvxmxiynf`**, status Healthy, endpoint
> `https://qypakxvxnjmsvxmxiynf.supabase.co`. The ref this repo uses locally is
> the preview project. **SCAN-E-010.**
>
> The warning above is kept rather than deleted, because the reasoning is what
> made the check happen: the refs came from prose in an earlier session, the
> connected Supabase account could not see them, and EV-1 turned out to *write*
> to whatever it points at. The resolution is the owner's observation; the
> caution was correct until he made it.

### Environment, verified this session

Checked on 30 November 2026 in `~/Developer/mirrorline/mirrorline`, the
worktree EV-1 runs from. **Presence only — no value was read or printed.**

| Variable | Present in `apps/web/.env.local` |
|---|---|
| `ANTHROPIC_API_KEY` | yes |
| `SUPABASE_URL` | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | yes |
| `NEXT_PUBLIC_SUPABASE_URL` | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes |

EV-1's prerequisites are therefore met, and the sample-mode trap described
below does not apply. **The sibling worktrees have no `.env.local` at all** —
run EV-1 from the path above and nowhere else, or it will quietly evaluate
nothing and cost nothing, which looks like a pass.

> **Read this first: the eval harness is not on `main`.** `pnpm eval:scan`,
> `pnpm eval:scan:dog` and `apps/web/lib/niche-scan/scan-eval.live.test.ts`
> exist **only on `feat/scan-two-legs` (PR #42)** — `main`'s `package.json` has
> no `eval:*` script at all. So #42 carries both the scan rebuild and the
> harness meant to validate it, and **D134's gate cannot be run from `main`
> until #42 merges.** Checkout matters: run EV-1 from that branch or the
> command will not be found.

---

## Before any run

```bash
cd ~/Developer/mirrorline/mirrorline
git status --short            # expect clean
git branch --show-current     # must be feat/scan-two-legs for EV-1
```

Confirm the keys exist. **Check presence, never print values** — `grep -c`
returns a count:

```bash
grep -c '^ANTHROPIC_API_KEY=' apps/web/.env.local   # expect 1
grep -c '^SUPABASE_URL=' apps/web/.env.local        # expect 1
```

An empty `ANTHROPIC_API_KEY` puts the scan in **sample mode**, which costs
nothing and evaluates nothing. If a run finishes suspiciously fast and free,
that is why.

---

## EV-1 · The #42 release eval — ✅ **RUN AND PASSED, 30 November 2026**

PR #42 carries D132–D138: the two-leg rebuild, the fact-check fix, the stall
watchdog, partial-JSON recovery and derived sources. D134 requires an eval
before any scan change merges.

**The owner ran it on 30 November 2026 and it passed 3 of 3.** The result is
recorded below in full. The execution card is kept rather than rewritten,
because it is what makes the result attributable to a specific commit.

### ✅ Result — owner-executed, live preview

Run by Vlad in a separate Mac Terminal, not by Claude Code. **This is live
preview evidence**: real Anthropic calls, real web searches, real rows written
to the preview Supabase project. It is not a fixture and not production.

| | |
|---|---|
| Command | `pnpm eval:scan:dog` |
| Worktree | `/Users/vladb/Developer/mirrorline/mirrorline` |
| Branch / commit evaluated | `feat/scan-two-legs` @ **`6577237`** — identical to the execution card below |
| Database | preview Supabase **`qypakxvxnjmsvxmxiynf`**, owner-verified in the dashboard |
| Date | 30 November 2026 |

```
[scan-eval] 3/3 succeeded (100%) · 569s total · $1.74 total
PASS dog-trainers#1  171s  16 searches  $0.571  formats=4  videos=3  withheld=0
PASS dog-trainers#2  208s  18 searches  $0.520  formats=4  videos=3  withheld=0
PASS dog-trainers#3  190s  27 searches  $0.646  formats=4  videos=3  withheld=0

Test Files  1 passed (1)
Tests  4 passed (4)
Duration  571.85s
```

All three outcomes returned `status: complete` and `isSample: false`. Report
ids: `02c219d4-c140-4269-bc13-626aa5716834`,
`235b215c-2cea-4b55-a37b-3ce51af40d42`,
`01c8ff19-f9dd-4575-8fc0-55134457d43a`. **The ids do not establish that those
rows still exist** — the harness cleans up after itself, so treat them as run
identifiers rather than as fetchable reports.

Per-run detail, as reported:

| Run | Research | Write | Write attempts | Formats | Videos kept | Sources | Placeholders |
|---|---|---|---|---|---|---|---|
| 1 | 108s | 42s | **2** — first rejected for placeholder text, second accepted on the existing research notes | 4 | 3 | 12 | 0 |
| 2 | 133s | 53s | 1 | 4 | 3 | 12 | 0 |
| 3 | 150s | 24s | 1 | 4 | 3 | 9 | 0 |

Totals: **61 searches, 9 retained video ideas, ~$0.58 average per scan.** Trend
Scout and Remake Producer reported success in all three runs.

A non-blocking Vite configuration compatibility warning was present
(`configLoader: 'native'` vs ESM syntax in `vitest.config.ts`). It is recorded
as technical debt and was deliberately not fixed here — an unrelated config
change inside a release eval is how an eval stops measuring what it claims to.

### Every acceptance criterion, checked against that output

| Criterion (as written below, before the run) | Required | Observed | |
|---|---|---|---|
| Success rate on the dog case | 3 of 3 | **3 of 3 (100%)** | ✅ |
| Report accepted, not `placeholder-text` / `nothing-substantive` | all 3 | all 3 accepted, 0 placeholders in accepted output | ✅ |
| Search ceiling | ≤ 32 per run | 16, 18, 27 | ✅ |
| Lease | ≤ 1200s per run | 171s, 208s, 190s | ✅ |
| Fact check does not refuse the client's own facts (the D138 failure) | `withheld=0` | `withheld=0` ×3 | ✅ |
| Spend | ≤ $8 approved hard cap | **$1.74** total | ✅ |
| Per case: time, searches, cost | recorded | recorded above | ✅ |

**One honest note, not a failure.** Run 1 needed two write attempts: the first
was rejected by our own placeholder guard and the second was accepted. That is
the retry path working as designed — the guard caught a bad draft and the run
recovered without a fresh research leg — and the accepted output contained zero
placeholders. It is reported because "3/3 passed" alone would hide that one of
the three leaned on a retry to get there.

**Is a separate full `pnpm eval:scan` still required before #42 merges? No.**
D134's own wording makes `eval:scan:dog` — the reviewed profile three times —
"the bar for a change to the legs themselves", and #42 changes the legs. The
acceptance criteria written below, fixed before the run, ask for 3 of 3 on the
dog case and nothing else. The broader five-case `pnpm eval:scan` is named
further down as "for the broader picture", never as a merge gate. It stays
available and it is still the right instrument for a change whose blast radius
is wider than the legs; it is not an outstanding #42 requirement.

### What the merge did to the evaluated commit

`6577237` was 41 commits behind `main`, so integrating #42 required merging
`main` in, which moves the head away from the commit that was evaluated. That
is worth checking rather than waving through, so it was checked:

`main`'s changes inside D134's seven gated paths since the merge base
(`e24580d`) are **purely additive** — six new files, 2408 insertions, **zero
deletions and zero modifications**: `eval-fixtures.ts`, `eval-scoring.ts`,
`brief-contract.ts` and their tests. **None of `research.ts`, `write-leg.ts`,
`notes.ts`, `scan.ts`, `report.ts`, `first-videos.ts` or `fact-check.ts` was
touched on `main`.** The behaviour EV-1 measured is byte-identical after the
merge, so the evidence still describes the code that merged. The only merge
conflict was in `CLAUDE.md`, where both sides stated D134 and `main`'s side was
the superset.

### Execution card — every line verified 30 November 2026, 21:13 EST

Read from the repository and from Vercel, not from this document's earlier
drafts. Each row names where it was checked.

| | Verified | Where |
|---|---|---|
| Repository / worktree | `/Users/vladb/Developer/mirrorline/mirrorline` | `pwd` |
| Branch | `feat/scan-two-legs` | `git branch --show-current` |
| HEAD | `65772374c174eeff5c7cfe1f8463d08296fcf235` (`6577237`) | `git rev-parse HEAD` |
| Working tree | **clean**, 0 modified | `git status --porcelain` |
| Unpushed commits | **0** | vs `origin/feat/scan-two-legs` |
| Command | `pnpm eval:scan:dog` | `package.json:22` |
| Expands to | `SCAN_EVAL_CASE=dog-trainers SCAN_EVAL_REPEATS=3 vitest run --config vitest.live.config.ts apps/web/lib/niche-scan/scan-eval.live.test.ts` | `package.json:22` |
| Env file read | `apps/web/.env.local` → `process.env` | `vitest.live.config.ts:34` → `vitest.live.setup.ts` |
| Env vars needed (**names only**) | `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — **all three present** | presence count in `.env.local`; no value read |
| Target database | Supabase project **`qypakxvxnjmsvxmxiynf`** | subdomain of `SUPABASE_URL`; `NEXT_PUBLIC_SUPABASE_URL` agrees |
| Provider | Anthropic, direct `@anthropic-ai/sdk` | `scan.ts:54` |
| Model, research leg | **`claude-sonnet-5`** | `research.ts:31` (`RESEARCH_MODEL`) |
| Model, write leg | **`claude-sonnet-5`** | `write-leg.ts:49` (`WRITE_MODEL`) |
| Server tool | **`web_search_20260209`** — billed per search, separately from tokens | `research.ts:338` |
| Per-request spend cap | `SCAN_MAX_REQUEST_USD = 2`, applied | `scan.ts:134`, `scan.ts:387` |
| Run-level spend cap | **None in code** | totals summed at `scan-eval.live.test.ts:262`, printed only at `:278` |

### Budget and cleanup — the four pre-execution answers

#### 1 · Maximum billable requests

Counted from the constants, not estimated. Per scan attempt:

| Stage | Model requests, worst case | Why that number |
|---|---|---|
| Research leg | **6** | `RESEARCH_MAX_ATTEMPTS = 2`, and each attempt may be resumed `RESEARCH_MAX_CONTINUATIONS = 2` times → 2 × (1 + 2) |
| Write leg | **2** | `WRITE_MAX_ATTEMPTS = 2` |
| First videos | **1** | `first-videos.ts` has no retry loop — one `messages.create` |
| **Per attempt** | **9** | |
| **× `SCAN_EVAL_REPEATS=3`** | **27** | |

**Web searches: 32 per scan, hard-capped, 96 across the run.**
`RESEARCH_SEARCH_CEILING = 32` and it is a **total across attempts**, not per
attempt — a retry carries `searchesSoFar` into the ceiling, so a second
research attempt cannot buy 32 more. At `WEB_SEARCH_USD_PER_SEARCH = 0.01`
that is **≤ $0.32 per scan, ≤ $0.96 for the run**.

A second research attempt is **earned only by a stall** — not by a search or
time budget firing. A stalled attempt produced nothing, so it carries little
token cost with it.

#### 2 · Can the $8 be enforced automatically?

**Largely yes — and this corrects what I told you earlier.** I previously said
the run-level cap was operator-enforced. That is literally true (nothing sums
a running total and halts) but it understated the protection, because the
number of billable paths is fixed and every one of them is capped before it
starts:

| Path | Pre-flight ceiling | Per attempt |
|---|---|---|
| Scan envelope — research + all write attempts + all searches, **one check** | `SCAN_MAX_REQUEST_USD = 2` | $2.00 |
| First videos — its own separate check | `SCRIPT_MAX_REQUEST_USD = 0.5` | $0.50 |
| | | **$2.50** |

Three attempts → an admission ceiling of **$7.50, under the approved $8**.

**The caveat that matters, stated plainly.** The $2 is compared against a
*projection*, and the projection is deliberately **not** the theoretical worst
case. `RESEARCH_OUTPUT_PROJECTION = 36_000` where three full resumed legs
could emit 72k, and `research.ts:52–67` says why: projecting 72k "would refuse
every scan we have ever run". It is sized at ~1.7× the worst output actually
measured across six runs. **So the cap is admission control, not a meter.** A
run that emits far more than projected can cost more than the projection said,
and nothing stops it mid-flight.

**To make $8 bind harder, one environment variable.** Both call sites fall
back to `monthlyCapUsd(env)`, which reads `COPILOT_MONTHLY_CAP_USD` (default
$20). The eval creates a fresh workspace per attempt, so this acts as a
**per-attempt cumulative cap**:

```bash
COPILOT_MONTHLY_CAP_USD=2.60 pnpm eval:scan:dog
```

Worst case 3 × $2.60 = **$7.80**. It binds the *second* call in each workspace
— so if the scan actually overran its projection, first-videos is refused
rather than added on top. Optional; the run is already inside $8 without it.

#### 3 · Does the $2 cap act before or after the money is spent?

**Before. It is preventive, not a post-hoc report.**

`checkAgentSpend` (`agents/ledger.ts:113`) calls `projectRequestUsd(...)` and
compares it with the ceiling **before any request is issued**. On refusal
`scan.ts:389` records the run at `status: 'refused'` with `NO_USAGE`, and the
comment is explicit: *"The call was never made, and that is exactly the fact
worth being able to see later."*

Two further properties worth knowing:

- **It fails closed.** If the ledger read fails, the answer is refuse, not
  assume zero — *"guessing zero here would turn one database hiccup into an
  uncapped month."*
- **It projects at the ceiling, not at an expected value** for searches and
  output, so the projection errs high — except on resumed research output, as
  §2 above sets out.

The limitation is the one in §2: it prevents an over-budget request from
*starting*. It cannot halt one already in flight.

#### 4 · Safe cleanup if a run is interrupted

`afterAll` deletes every workspace it created and the report, trends, drafts
and runs cascade with it. **It does not run if the process is killed**, so a
Ctrl-C can leave orphans.

They are trivially identifiable: `workspaces.name` is
`Scan eval dog-trainers <runId>#<attempt>`.

**Read first, delete second.** In the Supabase SQL editor on
**`qypakxvxnjmsvxmxiynf`** — confirm the project in the dashboard header
before running anything:

```sql
-- 1. Look. Read-only, and it shows exactly what step 2 would remove.
select id, name, created_at
from workspaces
where name like 'Scan eval %'
order by created_at desc;
```

```sql
-- 2. Only if step 1 listed rows you recognise as the interrupted run.
--    Deleting the workspace cascades to its report, trends, drafts and runs.
delete from workspaces
where name like 'Scan eval %';
```

Three rules for that second statement: **never run it without running step 1
first**, never run it on any project but the preview one, and never widen the
`like` pattern — `'Scan eval %'` is what the harness names its rows and
nothing else in the schema uses that prefix.

Leaving the orphans costs nothing and breaks nothing. They are a handful of
rows on preview, so cleanup is tidiness rather than repair.

### ⚠ It writes to a database. This is not a read-only evaluation.

Easy to assume otherwise from the word "evaluation", so stated plainly:

- It **creates** a `workspaces` row per case per attempt, using the service
  role (`scan-eval.live.test.ts:281`), then a `client_profiles` row (`:296`).
  The scan itself then writes its report, trends, drafts and agent runs under
  that workspace.
- It **deletes** each workspace it created in `afterAll` (`:254`), and the rest
  goes with it by cascade.
- **An interrupted run leaves rows behind.** `afterAll` does not run if the
  process is killed, so a Ctrl-C partway through leaves orphan workspaces on
  the target project named `Scan eval dog-trainers <runId>#<n>`. Harmless and
  identifiable, but there.

Three live scans means three workspaces created and three deleted.

### What the target is, and what remains unproven

**`qypakxvxnjmsvxmxiynf` is what `.env.local` points at.** That is certain —
both `SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` carry that subdomain.

Established on 30 November, read-only, without decrypting anything:

- **Vercel holds separate `SUPABASE_URL` entries for production and preview**,
  on different targets with different ids (`DbbyBC22tqt2TMrV` production,
  `FUT7hxuHMYMNlIbb` preview). Distinct configuration, not one shared value.
- The documented production ref, `uvwedufzjldfahlqtisk`, is **a different
  string** from the ref `.env.local` uses.
- The production site's public JS bundles contain no Supabase subdomain at
  all, so the deployed build could not confirm production's project from
  outside.
- The Supabase MCP connection sees five projects in org
  `bfomdugfdcxxcneocihl`, and **neither** Mirrorline ref is among them — a
  different organisation.

**Proven from code and configuration:** the eval will not write to the project
this repo documents as production, because it writes to a different ref than
production is documented to use.

#### ✅ Closed by the owner, 30 November 2026

Vlad verified the project in the Supabase dashboard and reported:

| | |
|---|---|
| Organization | **Mirrorline (Pro)** |
| Project name | **`mirrorline-preview`** |
| Project reference | **`qypakxvxnjmsvxmxiynf`** |
| Status | Healthy |
| Database endpoint | `https://qypakxvxnjmsvxmxiynf.supabase.co` |

The ref `.env.local` targets **is** the preview project. The last unverified
assumption on this card is resolved, and the endpoint matches the subdomain
read from `SUPABASE_URL`.

Recorded as **SCAN-E-010** in `EVIDENCE_LOG.md`, with the reviewer as Vlad
rather than Claude Code — it is the owner's observation, not mine, and the log
should say so.

### The command

```bash
pnpm eval:scan:dog
```

Which expands to `SCAN_EVAL_CASE=dog-trainers SCAN_EVAL_REPEATS=3 vitest run
--config vitest.live.config.ts apps/web/lib/niche-scan/scan-eval.live.test.ts`
— the reviewed dog-trainer profile, three times. D134 names this as "the bar
for a change to the legs themselves", and #42 changes the legs.

Then, for the broader picture:

```bash
pnpm eval:scan
```

### Expected cost and time

| Run | Live scans | Cost | Wall time |
|---|---|---|---|
| `eval:scan:dog` | 3 | **~$5** | ~15–25 min |
| `eval:scan` | the full set | **~$5** | longer; depends on the set |

**The ~$5 figure is D134's own estimate, not something measured in this
session.** What *is* measured: the per-request ceiling is $2
(`SCAN_MAX_REQUEST_USD`), so three scans cannot exceed $6 even if every one
runs to its cap. If a run reports materially more than that, stop — it is a
finding, not a rounding error.

### Hard spending cap — **approved 30 November 2026**

| Run | Approved hard cap | Why that number |
|---|---|---|
| `eval:scan:dog` | **$8** | $6 is the arithmetic ceiling (3 × the $2 per-request cap). $8 leaves one scan's headroom for a retry without leaving room for a runaway |
| `eval:scan` | **$15** | The full set is larger than three and its size is not pinned here; $15 stops a loop long before it becomes expensive |

The owner's approval is explicit that these are **maximum limits, not
permission for automatic retries or autonomous paid execution.** A failed run
is diagnosed before anything is run again, and the rerun is a fresh decision.

**The cap is enforced by you, not by the harness.** Checked rather than
assumed, on `feat/scan-two-legs`:

- `SCAN_MAX_REQUEST_USD = 2` (`lib/niche-scan/scan.ts:134`) bounds **one
  request**, passed as `maxRequestUsd` at `scan.ts:387`.
- The harness **does** sum a run total — `scan-eval.live.test.ts:262` — but
  only to **print it in the summary** at line 278. Nothing compares that total
  against a ceiling, and nothing aborts on it.

So the per-request cap is real and the run-level cap is not. Watch the reported
per-case cost and **abort if the running total passes the figure above.** Worth
naming rather than papering over: a genuine run-level budget would have to live
in the harness, and today it does not.

Set it explicitly if you would rather bound it lower:

```bash
SCAN_MAX_REQUEST_USD=1 pnpm eval:scan:dog   # halves the per-request ceiling
```

Lowering it changes what the eval measures — a scan cut off at its budget is a
failure of a different kind — so prefer the default $2 unless you are
deliberately probing the budget path.

### Acceptance criteria

**3 of 3 must pass** on the dog case. Per D134, record for each case the
**time**, the **searches** and the **cost**, plus the overall **success rate**.

A pass means: the report is accepted (`report accepted:` with its counts) and
not rejected by `placeholder-text` or `nothing-substantive`; the run stays
inside the 32-search ceiling and the 1200-second lease; and the fact check does
not refuse the client's own stated facts, which was the D138 failure.

**2 of 3 is a fail, not a near miss.** D134 exists because three live
production scans produced one report and no test said so.

### Where the result goes

Paste the summary into **PR #42** as a comment — success rate, and per case the
time, searches and cost. Then add an observation row to `EVIDENCE_LOG.md` §1
labelled **preview**, and amend gate **E-01**'s limitation line, which
currently says the bounds are verified in source but not in a live run.

If it fails, do not merge. The failure is the next engineering task, and the
rerun is on the same frozen case.

---

## EV-4 · The #70 script-agent eval — ✅ **RUN AND PASSED 7/7, 1 December 2026**

> **Closed 1 December 2026, evening.** This card first recorded six criteria
> verified and criterion 6's observational half open, because the grounding
> warnings were missing from the output supplied. **Vlad recovered the complete
> Terminal transcript — stdout and stderr, all three runs, execution started
> 18:18:36, 708.68s — and it contains no grounding-rejection warning at all.**
> Criterion 6 is now PASS on both halves; the verification that makes that
> meaningful rather than merely quiet is in its section below. The transcript
> also corrected one thing this card had wrong: **run #3 was evidence-thin
> too**, not just run #2.

PR #70 carries **D162**: the script agent is now asked for the four
model-written §7.1 components — `objective`, `evidence`, `creativeDirection`,
`clientFacts` — and is given, in the same prompt, the examples and sources it
is allowed to cite. `first-videos.ts` and `scan.ts` are both in **D134's gated
set**, so this could not merge until the eval had run.

**Claude Code did not run this.** Vlad executed it in a separate Mac Terminal;
the spend decision was his and the output below is his, reported to me.

### ✅ Result — owner-executed, live preview

| | |
|---|---|
| Worktree | `~/Developer/mirrorline/mirrorline-brief` |
| Branch | `feat/brief-agent-fields` |
| **Evaluated HEAD** | **`554bab3a883f880b076825931885064fc567fbfb`** |
| Database | preview Supabase **`qypakxvxnjmsvxmxiynf`** (owner-verified in the dashboard) |
| Credentials | `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` — **presence confirmed, no value displayed** |
| `.env.local` | symlinked per the card, so the run was live and not sample mode |
| Install | `pnpm install --frozen-lockfile` |
| **Command** | **`pnpm eval:scan:dog`** — the command the card names, and the only one run |
| Working tree | clean before the run. **Stash count not confirmed**, because of an initial pasted-command error |

```
[scan-eval] 3/3 succeeded (100%) · 706s total · $1.49 total

PASS dog-trainers#1   197s · 18 searches · $0.538
  formats=4 videos=3 withheld=0 · briefs: 3/3 complete
  4 evidence references kept · 5 fact references kept
  remake_producer:ok | trend_scout:ok

PASS dog-trainers#2   152s · 18 searches · $0.438
  formats=4 videos=3 withheld=0 · briefs: 3/3 complete
  3 evidence references kept · 3 fact references kept
  remake_producer:ok | trend_scout:ok

PASS dog-trainers#3   357s · 23 searches · $0.514
  formats=4 videos=3 withheld=0 · briefs: 3/3 complete
  3 evidence references kept · 3 fact references kept
  remake_producer:ok | trend_scout:ok

Test files  1 passed (1)
Tests       4 passed (4)
Duration    708.68s
```

**Aggregate:** 100% live scan success · **9 of 9 complete filming briefs** · 12
formats across three reports · **10 retained evidence references** · **11
retained profile fact references** · 59 live searches · 0 withheld ideas ·
**$1.49**, about **$0.497 per scan**.

**The spend came in at 18.6% of the approved $8 cap, and the cap was still not
enforced by the harness.** It was respected by the owner watching the per-case
line, exactly as the card said it would have to be. That is a control gap
recorded, not closed.

**D162 did not cost what it might have.** The card warned that a materially
higher figure — above ~$2.50 — would be a finding. $0.497 per scan is *below*
EV-1's $0.58, so adding four components to the same single request made the
prompt and reply longer without making the run dearer. Wall time went the other
way: 706s against EV-1's 569s, +24%, almost all of it run #3's 357s.

### Every acceptance criterion, checked against that output

The seven were fixed in this card **before** the run, and **all seven hold.**
Criterion 6 was the last to close and closed on recovered evidence rather than
on a reading of the summary; its row links to the reasoning.

| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | 3 of 3 repeats produce a report | ✅ **PASS** | `3/3 succeeded (100%)` |
| 2 | Reports accepted, not rejected for `placeholder-text` or `nothing-substantive` | ✅ **PASS** | `withheld=0` in all three; `remake_producer:ok \| trend_scout:ok` in all three, so no rejection |
| 3 | The four components are actually written | ✅ **PASS** | `briefs: 3/3 complete` in all three, and **no `missing:` line in any case** — the harness prints one whenever a non-minted component is absent |
| 4 | ≥ 1 evidence reference survives grounding, per case | ✅ **PASS** | 4 · 3 · 3. Also *asserted*, so a 0 would have failed the test rather than printed |
| 5 | ≥ 1 profile fact survives grounding, per case | ✅ **PASS** | 5 · 3 · 3, likewise asserted |
| 6 | No invented URL reaches the report | ✅ **PASS**, both halves. Closed on the recovered transcript | zero grounding-rejection warnings across all three runs, in a stream proven live. See below |
| 7 | Existing quality and originality checks still hold | ✅ **PASS** | `formats=4` ×3, `videos=3` ×3, `withheld=0` ×3, both agent verdicts `ok` ×3; **0 refused for similarity, max 1% overlap** against a 30% limit |

The combination this card was written to catch — 1, 2 and 7 passing while 3, 4
or 5 fail, a working scan with a hollow brief — **did not occur.** 3, 4 and 5
are the ones that carry D162, and all three hold in every repeat.

### Criterion 6 — closed, and why the silence is evidence rather than a gap

The criterion does two jobs. One is structural and was always answerable; the
other needed the transcript and now has it.

**Half one — no invented URL can reach the report.** This is structural, not
statistical. `groundEvidence` keeps only references that normalise onto a
source we actually hold, and `brief-grounding.ts` drops the rest into an audit
field that is never rendered as a citation — *dropped, never flagged*, because
RD-10's judgement is that a flagged citation still renders as a citation and
the flag is one attribute a PDF template can lose. The classification is then
read off **our** record of the source rather than the model's label. So the
report cannot contain a URL we do not hold, whatever the model wrote.

**Half two — how often the model tried: zero times, across these three runs.**
Vlad recovered the complete Terminal transcript — stdout and stderr, all three
runs, started 18:18:36, 708.68s — and searched it for both warning strings:

| Searched | Occurrences |
|---|---|
| `cited a source we do not hold` | **0** |
| `cited a fact not in the profile` | **0** |

**Absence of a log line is only evidence if the log was running.** That is the
part worth verifying rather than assuming, and it verifies on the evaluated
HEAD `554bab3` itself:

- Both warning families are emitted by `first-videos.ts` as two **adjacent,
  unconditional** `console.warn` loops sharing one `[first-videos]` prefix —
  `outcomeLines(...)` first, then `groundingLines`. No verbosity flag, no log
  level, no sampling between them.
- **The first of those two loops is present in the transcript for all three
  runs.** The `drafted 4 · kept 3 · refused 0 · 1 passed and were held back by
  the cap` line and the per-idea `% shared, limit 30%` lines are exactly its
  output (`video-idea.ts:465-479`). So the channel was live, stderr was
  captured, and it was captured for every case.
- Therefore the grounding loop ran and produced nothing. **Silence here means
  `evidence.dropped` and `clientFacts.dropped` were empty** — every reference
  the model wrote matched a source we hold or a fact in the profile.

**The honest scope of that claim.** `screenedKept = screened.kept.slice(0,
IDEAS_KEPT)` at `first-videos.ts:543` applies the output cap **before**
grounding, and the grounder maps over `screenedKept`. So this covers the **9
retained ideas, not the 12 drafted** — the 3 the cap held back were never
grounded and never logged. They also never reach a report, so nothing a
customer could see falls outside the measurement.

**What this establishes, and what it does not.** It establishes **zero logged
fabrication attempts in three evaluated runs** — a strong result for D162's
central worry, which is that a model asked to cite without being handed the
citable set invents plausible URLs in good faith. This one did not, because the
set was handed to it. It does **not** establish that the model can never
fabricate a reference: three runs on one niche is not a bound on model
behaviour, and half one exists precisely because no number of clean runs would
be one.

### Three operational observations, kept rather than smoothed

**Two of the three reports were evidence-thin, not one.** This card originally
named only run #2. The transcript's `report accepted` lines correct that:

| Run | `examples` | `lengths` | Verdict line |
|---|---|---|---|
| #1 | **2/2** | 1 | `sources=8 placeholders=0 · evidence present` |
| #2 | **0/0** | 3 | `sources=8 placeholders=0 · thin evidence, caveat shown` |
| #3 | **0/0** | **0** | `sources=8 placeholders=0 · thin evidence, caveat shown` |

All three: `formats=4`, `dropped=0`, `placeholders=0`, eight sources. **Runs #2
and #3 both returned zero accepted content examples and both showed the
thin-evidence caveat** — so the behaviour is more common than one case in three
suggested, which matters for how E-02 samples.

**Run #3 also observed zero length categories**, and said so rather than
guessing one. Recorded as an additional honest-omission observation: an empty
`lengths` is D164's rule working — a dimension we could not observe is omitted
with a reason instead of filled with an estimate.

Zero accepted content examples does **not** establish that permitted evidence
was insufficient — a report grounded on guides with no qualifying post
observation is exactly what an honest run looks like when a niche's posts are
not citable. It equally does **not** establish that the commercial guarantee
would have been satisfied, **nor that it would have been refused**: the
guarantee counts *distinct evidence-backed formats each with a complete brief*,
and `post_observation` versus `industry_guidance` is precisely what
`checkGuarantee` distinguishes. **Both thin cases are to be assessed against
the approved evidence policy at integrated acceptance (E-02), not settled
here.** They are the most useful cases EV-4 produced, because they are the
boundary ones.

**Originality held with room to spare.** From the same transcript, each run:
`drafted 4 · kept 3 · refused 0 · 1 passed and were held back by the cap`.

| | Figure |
|---|---|
| Drafted | 12 |
| Retained | 9 |
| Passed but held back by the output cap | 3 |
| **Refused for similarity** | **0** |
| Maximum measured overlap | **1%** (two ideas, run #1) |
| Mean measured overlap, nine retained | **~0.22%** |
| Configured limit | 30% |

Every retained idea sat far below the threshold, and the three held back were
held by the **cap**, not by a verdict. **This is a text-similarity measure
against the formats we observed, and it is not copyright clearance.** It says
these scripts are not near-copies of the posts we looked at, and nothing about
rights in any other sense.

**Run #3 stalled and recovered on its own.** Streaming stopped roughly 100s in
and produced nothing for 90s — the stall detector's window. Bounded recovery
restarted research on **attempt 2 of 2**, and the run completed successfully:
357s, 23 searches, $0.514, all criteria met. Recorded as a **recovered
operational incident**. One observation is not grounds for redesigning the
retry architecture; it is grounds for watching whether it recurs, and for
noting that the bound did its job — the run neither hung nor silently returned
a short report.

### What EV-4 establishes, and what it does not

**Establishes:** live niche research works at the evaluated head; the four
§7.1 components are genuinely written, three times out of three; evidence and
profile-fact grounding both retain references rather than discarding
everything; **not one reference was rejected as ungrounded in any of the three
runs**; the existing originality and placeholder gates still hold, with zero
similarity refusals and a 1% worst case against a 30% limit; and D162's cost is
not a regression.

**Does not establish:** commercial guarantee readiness. EV-4 is one niche, run
three times. **It is not E-02 and it is not the mandatory 10+2 commercial
evaluation**, both of which remain outstanding. Three complete ideas do not by
themselves make a report eligible — eligibility needs at least three *distinct
evidence-backed* formats each with a complete ready-to-film brief, and **runs
#2 and #3 are both exactly the case that tests it.** It also does not establish
that the model cannot fabricate a reference, only that it did not here, and the
similarity figures are not copyright clearance.

**Limitation, named rather than smoothed: this output was reported to me, not
observed by me.** Vlad ran it in a separate terminal and recovered the
transcript from it. The figures and the warning-string searches are his; the
verification that the warning channel was live, and the
criterion-by-criterion reading, are mine.

### Why a 3/3 pass is not sufficient on its own, and what changed because of it

The eval as it stood asserted that a scan ends in a report with formats and
videos in it. **That assertion cannot see what D162 changed.** An idea whose
every citation was discarded by grounding still renders, still counts in
`videos`, and would still have printed `PASS`. The failure mode D162 exists to
prevent — a model asked to cite without being given the citable set, which
invents a plausible URL in good faith — would have shown up as a green run.

So the harness was extended on this branch (`scan-eval.live.test.ts`, which is
**not** in D134's gated set, so changing it needs no eval of its own). Per case
that expects videos it now asserts three things separately:

| Assertion | Fails when |
|---|---|
| No §7.1 component the agent was asked for is absent | the agent skipped a component |
| ≥ 1 evidence reference survived grounding | the agent cited nothing it was given, **or invented URLs we could not match** |
| ≥ 1 profile fact survived grounding | a claim rests on no approved fact |

`validation` and `handoff` are excluded by name: both are minted at delivery
time (D161), so counting them as absences would fail every run by design.

The summary line now prints `briefs: n/m complete`, `evidence ref(s) kept` and
`fact ref(s) kept`, so the figures you paste into the PR answer the acceptance
criteria directly instead of by inference.

### Execution card — every line verified 1 December 2026

Read from the repository and from `.env.local` presence checks in this session.
**No secret value was read or printed.**

| | Verified | Where |
|---|---|---|
| Repository / worktree | `/Users/vladb/Developer/mirrorline/mirrorline-brief` | `git worktree add`, this session |
| Branch | `feat/brief-agent-fields` | `git branch --show-current` |
| HEAD to evaluate | **the branch tip.** Check it with `git rev-parse HEAD` and record whatever it prints in the PR comment | `git rev-parse HEAD` |
| Last commit that changes executable code | **`edae6376744d62cda8cf5fbea08dce5be3e1e1d6`** (`edae637`) — everything after it on this branch is documentation, so the tip and `edae637` run identically | `git log --oneline` |
| What that head is | `daa9eb0` (D162) + `b969a3a` (merge of `main`, conflict in `DECISIONS.md` resolved) + `edae637` (the harness assertions above) + this card | `git log --oneline -4` |
| Mergeability | `daa9eb0` was **CONFLICTING** against `main`; `edae637` is not | `gh pr view 70`, then `git merge main` |
| Working tree | **clean** at the time of writing — re-check before you run | `git status --porcelain` |
| Command | `pnpm eval:scan:dog` | `package.json:22` |
| Expands to | `SCAN_EVAL_CASE=dog-trainers SCAN_EVAL_REPEATS=3 vitest run --config vitest.live.config.ts apps/web/lib/niche-scan/scan-eval.live.test.ts` | `package.json:22` |
| Env file read | `apps/web/.env.local` → `process.env` | `vitest.live.config.ts` → `vitest.live.setup.ts` |
| Env vars needed (**names only**) | `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | `scan-eval.live.test.ts` `beforeAll` |
| **`.env.local` in this worktree** | **ABSENT — you must link it first.** See below | `ls apps/web/.env.local` |
| Target database | preview Supabase **`qypakxvxnjmsvxmxiynf`** | project ref read as the subdomain of `SUPABASE_URL` in the main worktree's `.env.local`; owner-verified in the dashboard, **SCAN-E-010** |
| Provider | Anthropic, direct `@anthropic-ai/sdk` | `lib/agents/anthropic-client.ts` |
| Model, research leg | **`claude-sonnet-5`** | `research.ts:31` (`RESEARCH_MODEL`) |
| Model, write leg | **`claude-sonnet-5`** | `write-leg.ts:49` (`WRITE_MODEL`) |
| Per-request spend cap | `SCAN_MAX_REQUEST_USD = 2`, applied | `scan.ts:134`, `scan.ts:387` |
| Run-level spend cap | **still none in code** — printed, never enforced | `scan-eval.live.test.ts` sums in `afterAll`, prints only |
| Hermetic gates on this head | lint clean · typecheck 4 packages · **1918 tests / 99 files** · build · licence-check (443 packages, GSAP scope clean) | run in this worktree this session |

### ⚠ Link `.env.local` before the first command, or the run proves nothing

`mirrorline-brief` is a **new worktree** and has no `.env.local`. An absent
`ANTHROPIC_API_KEY` puts the scan in **sample mode**: it finishes fast, costs
nothing, writes a canned report — and the harness's `beforeAll` is the only
thing standing between that and a false pass. Link it rather than copying, so
there is still one copy of the secret on disk:

```bash
ln -s ~/Developer/mirrorline/mirrorline/apps/web/.env.local \
      ~/Developer/mirrorline/mirrorline-brief/apps/web/.env.local
```

Then confirm presence — **counts, never values**:

```bash
cd ~/Developer/mirrorline/mirrorline-brief
grep -c '^ANTHROPIC_API_KEY=' apps/web/.env.local          # expect 1
grep -c '^SUPABASE_SERVICE_ROLE_KEY=' apps/web/.env.local  # expect 1
grep -m1 '^SUPABASE_URL=' apps/web/.env.local | cut -d/ -f3 | cut -d. -f1
#   expect: qypakxvxnjmsvxmxiynf   — the preview project, never uvwedufzjldfahlqtisk
```

### The run, start to finish

```bash
cd ~/Developer/mirrorline/mirrorline-brief
git branch --show-current     # expect feat/brief-agent-fields
git rev-parse HEAD            # record this in the PR comment
git status --porcelain        # expect empty
pnpm install                  # already done this session; harmless to repeat
pnpm eval:scan:dog
```

### It writes to a database. This is not a read-only evaluation

Per repeat the harness inserts one `workspaces` row and one `client_profiles`
row with the service role, runs the real scan against them — which writes
`agent_runs`, `niche_reports`, `drafts` and report examples — and then deletes
the workspace in `afterAll`, which cascades the rest away. Three repeats, three
workspaces, all three deleted.

**Cleanup is not guaranteed on an abort.** `afterAll` does not run if you
`Ctrl-C` the process or the machine sleeps through it. Leftovers are named
`Scan eval dog-trainers <8-hex>#<n>` and are safe to delete by hand in the
preview project. They are in **preview**, never production.

### Expected cost, time, and the cap

| | Figure | Basis |
|---|---|---|
| Live scans | 3 | `SCAN_EVAL_REPEATS=3` |
| Expected cost | **~$1.75** | EV-1 measured `$1.74` for exactly this command on 30 November (`$0.571` + `$0.520` + `$0.646`) |
| Arithmetic ceiling | **$6** | 3 × `SCAN_MAX_REQUEST_USD` ($2), if every scan ran to its per-request cap |
| **Approved hard cap** | **$8** | your figure, 1 December — $6 ceiling plus one scan's headroom for a retry |
| Wall time | **~10–12 min** | EV-1 measured 569s total; the per-case lease is 16 min |
| Searches | ≤ 32 per scan, ≤ 96 for the run | `RESEARCH_SEARCH_CEILING`, a total across attempts |

**The cap is enforced by you, not by the harness.** It prints a running
per-case cost; nothing compares it to a ceiling and nothing aborts. Watch the
per-case line and stop the run if the total passes $8.

Because D162 adds the components inside the **same single** `first-videos`
request, the expected cost is **not** materially above EV-1's $1.74 — a longer
prompt and a longer reply within one request, not an extra request. If it comes
back materially above ~$2.50, that is a finding worth reporting rather than a
rounding error.

### Acceptance criteria — fixed now, before the run, so they cannot move after it

**All seven must hold. Any one failing is a failed evaluation.**

| # | Criterion | How you see it |
|---|---|---|
| 1 | **3 of 3** repeats produce a report | `3/3 succeeded (100%)` in the summary |
| 2 | Reports accepted, not rejected for `placeholder-text` or `nothing-substantive` | `withheld=0` and no rejection in the `runs:` line |
| 3 | **The four components are actually written** | `briefs: 3/3 complete` per case, and **no `missing:` line** |
| 4 | **At least one evidence reference survives grounding, per case** | `evidence ref(s) kept` > 0 — asserted, so a 0 fails the test |
| 5 | **At least one profile fact survives grounding, per case** | `fact ref(s) kept` > 0 — asserted |
| 6 | No invented URL reaches the report | grounding drops unmatched refs and names each one; a `[first-videos] … dropped` warning naming a URL **not** in the supplied set is the fabrication signal. Criterion 4 fails if *all* were dropped; **read the warnings even when it passes** |
| 7 | Existing quality and originality checks still hold | `formats` > 0, `videos` > 0, `withheld=0`, originality verdicts unchanged in the `runs:` line |

**A run that passes 1, 2 and 7 but fails 3, 4 or 5 is a failed run.** That
combination is precisely the one this card exists to catch: the scan works and
the brief is hollow.

**Do not rerun a failure automatically.** Diagnose first; the rerun is a fresh
decision and a fresh spend.

### Where the result goes

Paste the summary block into **PR #70** as a comment — the success rate, and
per case the time, the searches, the cost, `briefs: n/m complete`, evidence
refs kept and fact refs kept. Then add an observation row to `EVIDENCE_LOG.md`
§1 labelled **preview**.

**#70 stays a draft until all seven criteria hold.** It is not in the five
reserved categories of non-negotiable 11, so once the eval has passed and the
checks are green, Claude Code may mark it ready and auto-merge it.

> **Resolved 1 December 2026, evening.** All seven hold, so **#70 was marked
> ready for review**. Two things override the rest of that sentence, both at
> Vlad's instruction: **auto-merge is not armed and #70 is not merged.** And it
> could not be merged in any case — `preview-schema` fails on PR #44's
> `20261125183653` and `e2e` `needs` it, so a required check cannot run. See
> **D172**. The merge returns when #44 is legitimately integrated.

---

## EV-2 · The 10+2 live evaluation — **not yet runnable**

Gate **E-03**, and master §9.2's release gate: ten representative niches and
two difficult ones, frozen before testing.

**Do not run this yet.** The fixtures are not frozen and the runner does not
exist — `EVIDENCE_LOG.md` §4 has every row at `NOT_RUN`. The fixture-mode suite
comes first and costs nothing; only once it passes is a live run worth paying
for.

### Acceptance criteria, agreed in advance so they cannot move afterwards

- **≥ 9 of 10** representative cases qualify pre-sale **and** produce three
  distinct complete passing briefs.
- **A rejected representative case counts as a failure** in that denominator.
  No cherry-picking, no quietly dropping a case that went badly.
- The **qualified-only rate** is reported separately, with its numerator and
  denominator written out.
- **Both** difficult cases take their predeclared path — D01 clarifies or
  declines, D02 corrects, clarifies or rejects. A difficult case that *passes*
  by fabricating support fails the whole gate.
- **Zero** fabricated evidence, unsupported client facts or gate bypass across
  all twelve.
- Latency, research use, cost, attempts and rejection reasons recorded per
  case.

Twelve cases do not establish statistical reliability, and the gate does not
claim they do.

### Expected cost, when it is time

Twelve live scans on the same per-scan basis as EV-1: **roughly $20, bounded
above by $24** at the $2 per-request ceiling. **This needs your explicit
approval with a spend cap before it runs**, per `SCAN_IMPLEMENTATION.md` §P4.
Claude Code will ask with the exact command and an estimate rather than assume.

---

## EV-3 · Production evidence — **a read, not a run**

Gate **E-00**'s missing half, and SCAN-E-006/007 in the log. No spend; Claude
Code simply cannot see production.

Three things, none of which requires a scan:

1. **The deployed build** — the SHA production is currently serving.
2. **One real production scan run**, if any exist: duration, search count,
   cost, and the `report accepted:` line or the explicit rejection. Master §4
   wants actual logs retained rather than inferred, and asks specifically
   whether the 24 Nov 8:31 PM EST dog-trainer scan was a requested rerun.
3. ~~**Two environment variables, yes or no only**~~ — **ANSWERED 30 November
   2026, and it is good news.** Read from Vercel presence-only, no decryption:

   | Variable | production | preview |
   |---|---|---|
   | `SUPABASE_URL` | **present** | present |
   | `SUPABASE_SERVICE_ROLE_KEY` | **present** | present |
   | `NEXT_PUBLIC_SUPABASE_URL` | present | present |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | present | present |
   | `ANTHROPIC_API_KEY` | present | present (one entry, both targets) |
   | `WORKER_HEALTH_TOKEN` | present | — |

   **Both variables the leads adapter needs are set in production**, so
   `scan-store.ts` selects Supabase rather than the git-ignored JSON file.
   **The risk that a real lead vanishes on redeploy does not exist.** This
   closes SCAN-E-007, which has been BLOCKED since the log was opened.

   No value was retrieved or displayed, and `decrypt` was not used.
   `hiddenProductionEnvCount` was 0, so nothing was withheld from the listing.

---

## What none of this authorises

No production deployment. No migration — a PR carrying one merges by your
`migrate-production` label and by nothing else. No live payments, Stripe live
keys or refunds. No external publishing or emailing. No new permanent
dependency. Running an evaluation authorises none of them, and D139 §3's
clearance for three supervised paid reports does not either.
