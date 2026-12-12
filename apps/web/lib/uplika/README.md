# `lib/uplika` — ported editorial checks

Four modules ported from **Uplika's agent plugin**, under the MIT licence.

| | |
|---|---|
| Source | `github.com/uplika/uplika-plugin` |
| Commit | **`0f5475e7e5482a9bc7c0a831e41677c52c630f6f`** |
| Licence | MIT — full text in [`./LICENSE`](./LICENSE) |
| Copyright | © 2026 Uplika (이화 STRING) |

The upstream repository was cloned **read-only** for reference. The plugin is
not installed, nothing here calls `api.uplika.com`, and no part of the plugin
runtime is vendored — these are ports of four Python scripts into TypeScript,
with no new dependency added to this repository.

| Here | Ported from |
|---|---|
| `hook-score.ts` | `skills/ig-reel/scripts/hookscore.py` |
| `beat-sheet.ts` | `skills/ig-reel/scripts/beats.py` |
| `humanize.ts` + `slop.ts` | `skills/ig-human/scripts/humanize.py` + `slop.json` |
| `caption-lint.ts` | `skills/ig-caption/scripts/caption.py` |

Reference documents — `skills/automations/SKILL.md` and
`skills/publish/references/*.md` — are copied verbatim under
`docs/plan/reference/uplika/`. They are reference only: nothing reads them and
no behaviour follows from them.

---

## The two boundaries, and why they are tested rather than written down

### 1. Brief checks are warnings. They never decide the guarantee.

`hook-score.ts` and `beat-sheet.ts` look at a brief and produce **sentences a
writer can act on**. They do not produce a verdict, and nothing in
`lib/guarantee` may read them.

This is not caution for its own sake. Upstream measured `hookscore.py` against
74 transcribed hooks and published both numbers: it separates a real hook from
a deliberately bad one well — **AUC 0.83** — and separates one creator's hits
from that same creator's misses **barely at all, AUC 0.56, against 0.50 for a
coin flip**. So it reliably catches a greeting, a preamble, a hook with
nothing concrete in it. It cannot tell you which of two decent hooks will
travel, and neither can anything else that only reads text.

A number with that provenance must not be shown to a customer as a figure
about their future, and must not gate a refund. `boundaries.test.ts` asserts
the import graph, because a rule that lives only in a comment is one import
away from being untrue.

Likewise `beat-sheet.ts`: its durations are a word count divided by a speaking
rate. Most people read between 150 and 200 words a minute, so a sheet is
routinely a fifth out. Fine for planning an edit, not a measurement, and never
a gate.

### 2. `humanize.ts` and `caption-lint.ts` are for our own copy.

They run over text **we** write, before a person publishes it. They are not in
the client script path, for two reasons:

- A client's script is written from their profile and checked against their
  approved facts. Rewriting its words afterwards would make the compliance
  check a statement about text nobody ships.
- A client who writes "utilise" has written their own word. Replacing it with
  ours is an edit we were not asked to make, on a voice that is not ours.

`humanize.ts` keeps upstream's own split: invisible characters and slop words
are rewritten, **structural tells are reported and never touched**, because
rewriting a sentence's shape needs judgement.

---

## Changes made in the port

Faithful where it matters; the heuristics, thresholds and wording of the
advice are upstream's. What differs:

- **TypeScript, not Python**, and the CLI layers (`argparse`, the ASCII
  renderers, `sys.exit` codes) are not ported. Nothing here prints; each
  module returns data.
- **`hookWarnings()` and `beatWarnings()` are new**, and are the functions the
  product is meant to call. They return notes only. The underlying scores stay
  available for ranking a batch of candidate hooks against each other, which
  is the one use the measurement supports.
- **`slop.ts` is generated** from `slop.json` rather than transcribed, so the
  two cannot drift. Upstream's structure patterns carry Python's inline `(?i)`
  flag, which JavaScript has no equivalent for; the prefix is stripped and the
  `i` flag applied when the expression is built. That is the only edit to any
  pattern.
- **Tests are written in English.** Upstream's are Korean (`test_*_ko.py`) and
  are not ported; these are new tests against the ported behaviour.
