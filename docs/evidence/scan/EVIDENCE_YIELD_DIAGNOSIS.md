# Why a scan comes back with no post-backed evidence

12 December 2026. Read from the existing run logs and the code they exercise.
**No paid run was made for this diagnosis.**

The symptom: roughly **one dog-trainer run in three** produces a report where
no brief carries post-backed evidence — EV-4 run #2, and Packet A run #2.
Under the guarantee each of those fails pre-send and becomes a refund.

---

## 1. There are exactly two ways a source can count as a post

`sources.ts` builds the source list from the notes, and the `kind` it stamps
is what later becomes `post_observation`:

| Note field | `kind` | Counts for the guarantee? |
|---|---|---|
| `notes.examples[].url` | `post` | **yes** |
| `notes.formats[].whereSeen[]` | `post` | **yes** |
| `notes.pages[]` | `guide` | no — `industry_guidance` |

`gate.ts` needs a `post_observation` per qualifying brief and
`MIN_QUALIFYING_FORMATS = 3` distinct formats. So the guarantee rests entirely
on those two fields being populated.

## 2. What the logs actually show

From the one repeat whose console output survived in
`packet-a-eval-run1.log`:

```
leg 1 research: 84s · 18 search(es) · formats=4 hooks=4 topics=5
                lengths=3 patterns=4 examples=0 pages=8
report accepted: … examples=0/0 dropped=0 sources=8 …
                 thin evidence, caveat shown
```

**`examples=0` on a repeat that nonetheless scored 4 post-backed references.**
That is the whole finding in one line. The richer of the two paths —
`examples`, the posts the model says it actually opened — returned **nothing**,
and the post-backed evidence came entirely from the other path,
`formats[].whereSeen`.

Across the three repeats, post-backed references were **4 · 0 · 3**, and the
`0` is the run that failed. Nothing else about that run was unusual: 18
searches, `end_turn`, a report produced, 4 formats, 3 videos.

So the mechanism is:

> `examples` is reliably empty. Post-backed evidence therefore depends on a
> single field, `whereSeen`. When that field also comes back empty, the report
> has **no post-kind source at all**, every brief is guidance-only, and the
> guarantee cannot be met.

One field, no redundancy, and it decides whether the report is refundable.

## 3. Why those two fields come back empty

**`whereSeen` is required by the schema and still permitted to be empty.**
`notes.ts:205` lists it in `required`, but `notes.ts:209` declares it
`{ type: 'array', items: { type: 'string' } }` with no `minItems`. `[]`
satisfies the contract. The parser then shrinks it further —
`urls(row.whereSeen, 4)` drops anything that is not a usable URL, which
includes the media-file links rule 2 forbids.

**It is the cheapest field to drop under pressure.** Rule 11 tells the model
its reply is cut off at a length and to keep notes short; rule 10 gives it a
search budget and warns that unwritten notes are lost. A URL is long, carries
no prose value, and omitting it still satisfies the schema. This is the same
shape as the defect D138 fixed for `sourcesUsed` — a field that *copies* rather
than *writes* is the first thing a model drops — except that fix is not
available here, because unlike `sourcesUsed` these URLs exist nowhere else to
be copied from.

**`examples` asks for more than the niche can supply.** It wants a post the
model opened, with a link, the format it belongs to, what happens in it, and
where it was found — and rule 6 says to leave numbers out unless the page
showed them, while rule 2 bars media links. Rule 9 then explicitly blesses
returning an empty examples list. The model takes that exit, correctly and
honestly, and the guarantee quietly loses its only redundancy.

**None of this is the model misbehaving.** Every rule it followed is a rule we
wrote for good reasons. The defect is that the guarantee depends on an optional
field and nothing notices when it is empty until the report is already written.

## 4. The budget headroom a fix can use

| Budget | Limit | Used in run 1 |
|---|---|---|
| Searches, instruction to the model | `RESEARCH_MAX_SEARCHES = 12` | — |
| Searches, hard cut-off | `RESEARCH_SEARCH_CEILING = 32` | **17 · 18 · 18** |
| Research wall clock | `RESEARCH_TIME_BUDGET_MS = 6 min` | 84s–199s |
| Spend projection | already assumes **32** searches | — |

**About fourteen searches and several minutes are already paid for and
unspent**, and the admission check already projects 32 searches, so using them
does not change what the run was admitted for.

## 5. The fix this points to

Not a change to the gate, the classification rules or the thresholds — the
report that fails today *should* fail today, because it genuinely has no
post-backed evidence. The gap is that we stop looking before we have what the
guarantee needs.

**A bounded supplementary research pass.** After leg one parses its notes,
count the formats that carry at least one usable post URL. If that is below
`MIN_QUALIFYING_FORMATS`, make **one** further, narrow call that names the
formats lacking a link and asks only for public post URLs for them — no prose,
no new formats, no new claims. Bound it by the searches left before 32, by a
slice of the research budget that is already allocated, and by a single
attempt with no retry. If it finds nothing, the report is thin and says so,
exactly as it does now.

What it must not do, and the reasons are the same ones that make the gate
worth having: never invent a URL, never promote `industry_guidance` to
`post_observation`, never relax `MIN_QUALIFYING_FORMATS`, never let a
supplementary URL attach to a format the research did not actually find. It
adds evidence or it adds nothing.

---

## 6. Amended 12 December: the URLs have to be traceable

The fix as first written accepted any well-formed URL the model returned.
Provenance was never checked, so an invented-but-plausible link would have
been cited. Corrected before any paid run: a URL now counts only if that
run's own search results contain it, everything else is dropped and logged,
and the evaluation fails on a single untraceable URL.

**Leg one has the same gap and it is still open.** `formats[].whereSeen` —
the field this whole diagnosis is about — has never been checked against the
research leg's search results either. Closing it is a change to the research
leg rather than to the top-up, and it is a separate decision.

