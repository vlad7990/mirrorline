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
> **Narrowed on 30 November, after a second read-only pass.** EV-1 *does* write
> to a database — see its execution card — so this matters more than the first
> version of this note assumed. What has since been established: `.env.local`
> targets `qypakxvxnjmsvxmxiynf`; Vercel keeps **separate** `SUPABASE_URL`
> entries for production and preview; and the documented production ref is a
> different string. **So the eval will not write to the documented production
> project.** What is still unproven is that this ref is *preview* rather than a
> third environment — one dashboard glance, and it is the only assumption left.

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

## EV-1 · The #42 release eval — **the one blocking merge**

PR #42 carries D132–D138: the two-leg rebuild, the fact-check fix, the stall
watchdog, partial-JSON recovery and derived sources. D134 requires an eval
before any scan change merges, and **it has not been run.** This is the first
engineering task in SCAN's queue.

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

**Proven:** the eval will not write to the project this repo documents as
production, because it writes to a different ref than production is
documented to use.

**Not proven:** that `qypakxvxnjmsvxmxiynf` is *the preview project* rather
than some third environment. Closing that needs either a decrypted comparison
against Vercel's preview `SUPABASE_URL` — which presence-only verification
forbids — or one look at the Supabase dashboard.

**Vlad: confirm from the dashboard that `qypakxvxnjmsvxmxiynf` is
`mirrorline-preview` before running.** It is a glance, and it is the last
unverified assumption on this card.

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
