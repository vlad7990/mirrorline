# Registered for VIDEO PIPELINE: the compliance gate cannot stop a generated customer outcome

> ## STATUS: OPEN — VIDEO ACTIVATION BLOCKER
>
> Recorded as a blocker by the owner on 2 December 2026. **No generated-footage
> path may be switched on for a live client while this is open**, because
> non-negotiable 6 makes the compliance gate the thing everything downstream
> depends on, and on this one question the gate returns `pass` when it should
> block.
>
> It does **not** block the $79 Niche Scan or the SPIK Automotive report: those
> produce briefs, the brief-side rule is closed (`fabricated-outcome-scene`),
> and no footage is generated or rendered by that path. It blocks the render
> and schedule path.
>
> Clears when VIDEO PIPELINE answers the three questions at the foot of this
> document and the gate can refuse a generated customer outcome. SCAN does not
> close this; VIDEO does.

Raised by SCAN, 2 December 2026, from the owner's Report V3 review item 4:
*"Verify that compliance rules prohibit generated footage from fabricating
actual customer results, testimonials or before-and-after outcomes. Disclosure
alone is insufficient."*

SCAN verified both halves of the product. **The brief-writing half had the gap
and SCAN has closed it. The rendering half has the same gap and SCAN does not
own it**, so it is written down here rather than fixed.

## What was checked

| Where | Owner | Verdict |
|---|---|---|
| `apps/web/lib/compliance/brand-objective.ts` | SCAN | Gap found, **closed** — see below |
| `apps/web/lib/report/view-model.ts` `COMPLIANCE_NOTES` | SCAN | Disclosure only, **corrected** |
| `apps/web/components/report/report-briefs.tsx` B-roll hint | SCAN | Said "Label it if generated" and nothing else, **corrected** |
| `services/pipeline/src/pipeline/compliance/rules.py` | **VIDEO PIPELINE** | **Gap open. This document.** |

## The gap, precisely

`check_ai_label` is the only rule in the gate that looks at generated footage,
and it is a pure **disclosure** rule:

```python
if cut.has_ai_scenes and not cut.ai_label_applied:
    return Finding(rule="ai-label", status="blocked", ...)
if cut.has_ai_scenes:
    return Finding(rule="ai-label", status="pass", message="generated scene, AI label applied")
```

A generated scene passes the moment `ai_label_applied` is true. Nothing in the
four rules asks **what the generated scene depicts.**

The other three do not cover it either:

- `check_banned_phrases` reads `cut.caption_text` only. Its `testimonial`
  pattern matches `our clients say` and `rated N stars` in the **caption**. A
  generated before-and-after with a neutral caption — "Recall, week one and
  week six" — matches nothing.
- `check_rights` asks whether a rights record exists for the footage. A
  generated scene is not somebody else's footage, so rights are satisfied by a
  record that has nothing to do with the fabrication.
- `check_near_duplicates` compares captions to each other.

**Result: a cut containing a generated depiction of a customer's result,
testimonial or before-and-after passes the compliance gate with an AI label
applied, and is schedulable.** Non-negotiable 6 makes this gate the thing
everything else depends on, and non-negotiable 7 bans invented customer results
outright rather than conditionally. A label discloses how the pixels were made;
it does not tell a viewer the outcome never happened.

## Why disclosure is not the remedy

This is the argument SCAN acted on in its own half, and it transfers:

> A labelled generated before-and-after is still a before-and-after that never
> happened, attributed to a business that has real customers. The label is a
> true statement about the production method sitting next to a false statement
> about a person's result. Disclosing the first does not repair the second.

## What SCAN did on its side, as a reference implementation

`brand-objective.ts` gained a fifth deterministic code,
`fabricated-outcome-scene`. It fires only when **both** halves are present in
the same passage — a generated-scene proposal *and* an outcome depiction — and
it takes no `BrandRequirements`, because there is no approved fact that makes a
fabricated customer result publishable, so the rule has no escape hatch.

The negative tests are the load-bearing ones and VIDEO will want equivalents:

- a genuinely filmed before-and-after of the client's own dog → **passes**
  (it is the best video on the list, and a rule that refused it would be worse
  than the gap)
- an AI establishing shot with no outcome in it → **passes**, and stays a
  disclosure question
- "the progress of the three steps" → **passes**; a structure note is not a
  claim about a customer

## What VIDEO PIPELINE has to decide

SCAN deliberately does not prescribe the shape, because the two sides see
different data. `brand-objective.ts` reads a brief's **words**; `rules.py` sees
a `Cut` with `has_ai_scenes`, `ai_label_applied` and `caption_text`. A text rule
over the caption would be weaker here than it is on a brief, because the
fabrication is in the footage rather than in the words.

Three questions, in the order they probably matter:

1. **Does a `Cut` carry anything describing what a generated scene depicts?**
   If not, that is the real finding and it is a model change, not a rule
   change. A gate cannot judge a depiction it is never shown.
2. **Should a generated scene in a cut whose source brief is outcome-shaped be
   `blocked` or `needs-review`?** SCAN blocks, because its bar is "no reading
   of the surrounding sentence rescues it". Whether a cut clears that same bar
   depends on question 1.
3. **Is the brief's `fabricated-outcome-scene` verdict worth carrying through
   to the cut**, so the pipeline inherits a decision already made against the
   full text rather than re-deriving a weaker one from a caption?

## Scope note

No change has been made under `services/` by SCAN. Non-SCAN rule files were
read and not edited. This document is the hand-off; the fix is VIDEO's call and
VIDEO's decision range (D150–D159).
