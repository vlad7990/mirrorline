"""An edit decision list for dead air, filler and restarts.

Ported from the Uplika plugin's `skills/yt-edit/scripts/deadair.py`
(https://github.com/uplika/uplika-plugin, commit 0f5475e, MIT), which in turn
credits Jakeschincariol/youtube-agent-skill (MIT). Full licence text in
`services/pipeline/THIRD_PARTY_LICENSES/uplika-plugin.MIT`. Nothing upstream is
installed, imported or executed; this is a rewrite against our own contract.

============================================================================
What it finds, and what it refuses to do
============================================================================

Three kinds of cut, newest problem first on the timeline:

* ``DEAD``   — silence between spoken cues, longer than the floor.
* ``FILLER`` — a cue that is *only* filler: "um", "so yeah", "basically".
* ``REPEAT`` — an abandoned take, where the speaker restarted the same opening.

**It never cuts the file and it never touches media.** It returns a list the
Multiplier applies, and `validate_cuts` is the guarantee that what it returns
is safe to apply. The source asset is kept, always — a render is a new
artifact, and non-negotiable 1 is about what we may hold, not about what we
may trim out of a client's own footage.

============================================================================
The rule that shapes the whole module: never cut inside meaningful speech
============================================================================

Upstream takes SRT/VTT cues, where a "cue" is given. **Our transcriber gives
words, not cues** — `cli_transcribe.py` emits `{engine, language, durationS,
wordCount, words:[{text,start,end}]}` and no segments at all. So the first job
here is to build cues from words, and that grouping is what decides where a
cut may legally fall.

Every cut this module emits is therefore one of exactly two shapes:

1. **Between cues** (``DEAD``), inside a silent gap, and even then it keeps a
   margin of ``floor / 2`` at each end so it never abuts a word.
2. **A whole cue** (``FILLER``, ``REPEAT``), removed at its own boundaries.

A cut that starts or ends in the middle of a cue carrying real words is a bug,
not a tuning choice, and `validate_cuts` raises `UnsafeCut` rather than
returning it. The tests assert that on every fixture, because "we are careful
about it" is not a property a reviewer can check.

============================================================================
English only, deliberately
============================================================================

Upstream also carries a Korean path and says plainly in its own header that it
is "heuristic, NOT calibrated". It is not ported. We have no Korean fixture, no
Korean reviewer and no way to tell a good Korean cut from a bad one, and an
uncalibrated heuristic that silently removes a client's speech is worse than an
absent feature. `cues_from_words` and `cuts_for` take their thresholds as
arguments, so adding a language later is a parameter and a fixture rather than
a rewrite. Recorded as D155.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable, Sequence

__all__ = [
    "Cue",
    "Cut",
    "UnsafeCut",
    "CUE_GAP_S",
    "DEAD_AIR_FLOOR_S",
    "cues_from_words",
    "cuts_for",
    "edit_decision_list",
    "validate_cuts",
]


class UnsafeCut(ValueError):
    """A cut that would land inside speech. Raised rather than returned."""


#: A silence this long or longer ends a cue. Below it, two words are one breath
#: of the same sentence. Chosen to match the dead-air floor so that every gap
#: big enough to be cut is also big enough to have split a cue — otherwise a
#: DEAD cut could be proposed inside what we still call one cue.
CUE_GAP_S = 0.45

#: Silence longer than this between cues is worth removing.
DEAD_AIR_FLOOR_S = 0.45

#: Upstream's list, unchanged. A cue matching this *in full* is filler.
_FILLER_ONLY = re.compile(
    r"^[\s,.\-]*((um+|uh+|er+|ah+|so|okay|ok|right|yeah|like|anyway|basically|"
    r"actually|you know|i mean|let me see|hold on)[\s,.\-]*)+$",
    re.I,
)

#: How many opening words must match for a restart to count, and how many there
#: must be before the comparison means anything. Upstream's 5 and 3.
_OPENING_WORDS = 5
_OPENING_MIN = 3


@dataclass(frozen=True, slots=True)
class Cue:
    """A run of words with no gap big enough to break it."""

    start_s: float
    end_s: float
    text: str

    @property
    def duration_s(self) -> float:
        return self.end_s - self.start_s


@dataclass(frozen=True, slots=True)
class Cut:
    """One interval the Multiplier may remove."""

    kind: str  # DEAD | FILLER | REPEAT
    start_s: float
    end_s: float
    why: str

    @property
    def duration_s(self) -> float:
        return self.end_s - self.start_s

    def as_dict(self) -> dict[str, Any]:
        return {
            "kind": self.kind,
            "startS": round(self.start_s, 3),
            "endS": round(self.end_s, 3),
            "why": self.why,
        }


def _normalise(text: str) -> list[str]:
    """Lowercase words, punctuation dropped. Upstream's `norm`, ASCII only."""
    return re.sub(r"[^a-z ]", "", text.lower()).split()


def is_filler_only(text: str) -> bool:
    """True when the cue carries nothing but hesitation."""
    return bool(_FILLER_ONLY.match(text))


def cues_from_words(
    words: Sequence[dict[str, Any]],
    *,
    gap_s: float = CUE_GAP_S,
) -> list[Cue]:
    """Group a faster-whisper word list into cues.

    This is the part upstream did not need. A cue breaks where the silence
    between two words reaches `gap_s`; everything closer is one breath. Words
    arriving out of order, or with an end before their start, are a transcriber
    fault rather than a cut decision, so they are skipped rather than trusted.
    """
    cues: list[Cue] = []
    current: list[str] = []
    start = 0.0
    previous_end = 0.0

    for word in words:
        text = str(word.get("text", "")).strip()
        if text == "":
            continue
        try:
            word_start = float(word["start"])
            word_end = float(word["end"])
        except (KeyError, TypeError, ValueError):
            continue
        if word_end < word_start:
            continue

        if current and (word_start - previous_end) >= gap_s:
            cues.append(Cue(start, previous_end, " ".join(current)))
            current = []

        if not current:
            start = word_start
        current.append(text)
        previous_end = max(previous_end, word_end)

    if current:
        cues.append(Cue(start, previous_end, " ".join(current)))

    return cues


def _previous_speech(cues: Sequence[Cue], index: int) -> int:
    """The last cue before `index` that is real speech, or -1.

    Upstream's reasoning, kept: comparing a restart against the *literal*
    previous cue misses every retake with an "um" between the two attempts,
    which is most of them.
    """
    j = index - 1
    while j >= 0 and (is_filler_only(cues[j].text) or cues[j].text.strip() == ""):
        j -= 1
    return j


def cuts_for(
    cues: Sequence[Cue],
    *,
    floor: float = DEAD_AIR_FLOOR_S,
) -> list[Cut]:
    """The edit decision list, ordered along the timeline."""
    cuts: list[Cut] = []
    repeated: set[int] = set()

    for i, cue in enumerate(cues):
        if is_filler_only(cue.text):
            cuts.append(
                Cut("FILLER", cue.start_s, cue.end_s, cue.text.strip()[:48])
            )

        if i:
            gap = cue.start_s - cues[i - 1].end_s
            if gap > floor:
                # The margin is why a DEAD cut can never clip a word: half the
                # floor stays at each end, so the removed interval is strictly
                # inside the silence.
                keep = floor / 2
                cuts.append(
                    Cut(
                        "DEAD",
                        round(cues[i - 1].end_s + keep, 3),
                        round(cue.start_s - keep, 3),
                        f"{gap:.2f}s gap",
                    )
                )

        if cue.text.strip() and not is_filler_only(cue.text):
            j = _previous_speech(cues, i)
            if j >= 0 and j not in repeated:
                opening = _normalise(cues[j].text)[:_OPENING_WORDS]
                if len(opening) >= _OPENING_MIN and opening == _normalise(cue.text)[:_OPENING_WORDS]:
                    repeated.add(j)
                    cuts.append(
                        Cut(
                            "REPEAT",
                            cues[j].start_s,
                            cues[j].end_s,
                            f'restart of "{" ".join(opening)}"',
                        )
                    )

    cuts = [cut for cut in cuts if cut.end_s > cut.start_s]
    cuts.sort(key=lambda cut: cut.start_s)
    return cuts


def validate_cuts(cues: Sequence[Cue], cuts: Iterable[Cut]) -> None:
    """Refuse any cut that would land inside meaningful speech.

    The module's one safety property, checked rather than asserted in prose. A
    cut is legal only if it is a whole cue removed at its own boundaries
    (FILLER, REPEAT) or lies strictly between two cues (DEAD).
    """
    boundaries = {(round(cue.start_s, 3), round(cue.end_s, 3)) for cue in cues}

    for cut in cuts:
        if cut.kind in {"FILLER", "REPEAT"}:
            if (round(cut.start_s, 3), round(cut.end_s, 3)) not in boundaries:
                raise UnsafeCut(
                    f"a {cut.kind} cut at {cut.start_s:.3f}-{cut.end_s:.3f} is not a whole cue"
                )
            continue

        for cue in cues:
            # Touching at a boundary is fine; overlapping the interior is not.
            if cut.start_s < cue.end_s and cue.start_s < cut.end_s:
                raise UnsafeCut(
                    f"a {cut.kind} cut at {cut.start_s:.3f}-{cut.end_s:.3f} overlaps speech "
                    f'at {cue.start_s:.3f}-{cue.end_s:.3f} ("{cue.text[:32]}")'
                )


def edit_decision_list(
    transcript: dict[str, Any],
    *,
    floor: float = DEAD_AIR_FLOOR_S,
    gap_s: float = CUE_GAP_S,
) -> dict[str, Any]:
    """The whole thing, from a `transcribe-source` payload to an EDL.

    The returned shape is what goes into the manifest revision and the QA
    report: the cuts, what they remove, and the runtime they land on. The
    caller keeps the source; nothing here writes media.
    """
    words = transcript.get("words") or []
    cues = cues_from_words(words, gap_s=gap_s)
    cuts = cuts_for(cues, floor=floor)
    validate_cuts(cues, cuts)

    duration = float(transcript.get("durationS") or (cues[-1].end_s if cues else 0.0))
    removed = sum(cut.duration_s for cut in cuts)

    return {
        "engine": transcript.get("engine"),
        "floorS": floor,
        "cueGapS": gap_s,
        "cues": len(cues),
        "cuts": [cut.as_dict() for cut in cuts],
        "removedS": round(removed, 3),
        "durationS": round(duration, 3),
        "outDurationS": round(duration - removed, 3),
    }


def load_transcript(path: str | Path) -> dict[str, Any]:
    """Read a `transcribe-source` JSON file."""
    return json.loads(Path(path).read_text(encoding="utf-8"))
