"""Audience retention, read from a CSV the client exports themselves.

Ported from the Uplika plugin's `skills/yt-retention/scripts/retention.py`
(https://github.com/uplika/uplika-plugin, commit 0f5475e, MIT). Licence text in
`services/pipeline/THIRD_PARTY_LICENSES/uplika-plugin.MIT`.

============================================================================
Why a CSV and not an API
============================================================================

**There is no API call here and there is not going to be one.** The client
exports the file from their own Studio — Analytics → a video → Engagement →
the audience-retention chart → download → "Audience retention" — and hands it
to us. That keeps this on the right side of non-negotiable 3 without needing a
token, a scope or a consent record, and it means the Performance Analyst can
say something useful about a video on day one rather than after an OAuth
dance.

The cost is that the numbers are only as fresh as the last export, which is
the honest trade and is said on the screen rather than hidden.

============================================================================
Three findings, because they have three different fixes
============================================================================

* ``hookLeakPct`` — what was lost in the opening. A script problem.
* ``cliffs``      — single steep drops: a specific moment people left at.
* ``slidePerUnit``— the steady bleed across the flat middle. Pacing, not
  content: upstream's note that you cut the middle rather than rewrite it is
  worth keeping, because it is the advice people get wrong.

Nothing here invents a benchmark. The one threshold with a word attached
(`verdict`) is upstream's and is labelled as a rule of thumb, not a standard —
non-negotiable 7 forbids inventing customer results, and an industry average
we cannot source would be exactly that.
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from typing import Any, Sequence

__all__ = [
    "RetentionPoint",
    "parse_retention_csv",
    "analyse_retention",
    "CLIFF_THRESHOLD_PCT",
    "HOOK_WINDOW_S",
]

#: A single drop steeper than this counts as a cliff rather than slide.
CLIFF_THRESHOLD_PCT = 0.8

#: The opening a hook is judged over.
HOOK_WINDOW_S = 30.0

#: Upstream's rule of thumb, kept with its hedge attached.
_HEALTHY_HOOK_LEAK = 25.0
_LEAKING_HOOK_LEAK = 40.0


@dataclass(frozen=True, slots=True)
class RetentionPoint:
    """One row: a position, and the percentage still watching."""

    position: float
    percent: float


def parse_retention_csv(text: str) -> list[RetentionPoint]:
    """Read Studio's export without assuming its column names.

    Studio's headings have changed more than once and are localised, so the
    parser takes the first two numeric values on each row and ignores
    everything else. A header row yields no numbers and drops out by itself.
    """
    points: list[RetentionPoint] = []

    for row in csv.reader(io.StringIO(text)):
        numbers: list[float] = []
        for cell in row:
            cleaned = cell.strip().replace("%", "").replace(",", "")
            try:
                numbers.append(float(cleaned))
            except ValueError:
                continue
        if len(numbers) >= 2:
            points.append(RetentionPoint(numbers[0], numbers[1]))

    return points


def _is_percent_axis(points: Sequence[RetentionPoint]) -> bool:
    """Studio exports either elapsed seconds or percent-of-video."""
    return max(point.position for point in points) <= 100.5


def analyse_retention(
    points: Sequence[RetentionPoint],
    *,
    duration_s: float | None = None,
) -> dict[str, Any]:
    """Hook leak, cliffs and slide, from at least eight points.

    `duration_s` is only needed to turn a percent axis back into seconds.
    Without it, cliff positions stay in whatever unit the export used and
    `atSeconds` is `None` rather than a guess.
    """
    if len(points) < 8:
        raise ValueError(
            f"a retention curve needs at least 8 points to say anything; this has {len(points)}"
        )

    percent_axis = _is_percent_axis(points)
    start = points[0].percent or 100.0

    if not percent_axis:
        hook_cutoff = HOOK_WINDOW_S
    elif duration_s:
        hook_cutoff = HOOK_WINDOW_S / duration_s * 100
    else:
        hook_cutoff = 10.0

    opening = [p.percent for p in points if p.position <= hook_cutoff]
    hook_leak = start - (min(opening) if opening else start)

    drops: list[tuple[float, float, float, float]] = []
    for previous, current in zip(points, points[1:]):
        lost = previous.percent - current.percent
        span = (current.position - previous.position) or 1.0
        drops.append((lost / span, previous.position, current.position, lost))

    def at_seconds(position: float) -> float | None:
        if percent_axis:
            return round(position / 100.0 * duration_s, 1) if duration_s else None
        return round(position, 1)

    steepest = sorted(drops, reverse=True)
    cliffs = [
        {
            "fromPosition": round(start_pos, 2),
            "toPosition": round(end_pos, 2),
            "lostPct": round(lost, 2),
            "atSeconds": at_seconds(start_pos),
        }
        for _, start_pos, end_pos, lost in steepest[:5]
        if lost > CLIFF_THRESHOLD_PCT
    ]

    middle = [rate for rate, start_pos, _, _ in drops if start_pos > hook_cutoff]
    slide = sum(middle) / len(middle) if middle else 0.0

    if hook_leak < _HEALTHY_HOOK_LEAK:
        verdict = "healthy"
    elif hook_leak < _LEAKING_HOOK_LEAK:
        verdict = "leaking"
    else:
        verdict = "severe"

    return {
        "points": len(points),
        "startPct": round(start, 2),
        "endPct": round(points[-1].percent, 2),
        "hookLeakPct": round(hook_leak, 2),
        # Labelled, because it is a rule of thumb and not a benchmark we can
        # source. Non-negotiable 7.
        "hookVerdict": verdict,
        "hookVerdictBasis": "rule of thumb, not an industry benchmark",
        "cliffs": cliffs,
        "slidePerUnit": round(slide, 3),
        "axis": "percent" if percent_axis else "seconds",
    }
