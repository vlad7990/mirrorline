"""English tests for the dead-air EDL.

Upstream ships `skills/yt-edit/tests/test_deadair_ko.py`, which is Korean only
and tests a path we deliberately did not port. These are new, and they are
written around the one property that makes the module safe to hand to the
Multiplier: **no cut ever lands inside meaningful speech.**
"""

from __future__ import annotations

import pytest

from pipeline.deadair import (
    Cue,
    Cut,
    UnsafeCut,
    cues_from_words,
    cuts_for,
    edit_decision_list,
    is_filler_only,
    validate_cuts,
)


def word(text: str, start: float, end: float) -> dict[str, object]:
    return {"text": text, "start": start, "end": end}


class TestCuesFromWords:
    """The part upstream did not need: our transcriber gives words, not cues."""

    def test_a_silence_at_the_threshold_breaks_a_cue(self) -> None:
        # Arrange — 0.5s of silence, above the 0.45s default.
        words = [word("hello", 0.0, 0.4), word("there", 0.9, 1.3)]

        # Act
        cues = cues_from_words(words)

        # Assert
        assert len(cues) == 2
        assert cues[0].text == "hello"
        assert cues[1].text == "there"

    def test_words_inside_one_breath_stay_one_cue(self) -> None:
        # Arrange — 0.1s apart, well under the threshold.
        words = [word("hello", 0.0, 0.4), word("there", 0.5, 0.9)]

        # Act
        cues = cues_from_words(words)

        # Assert
        assert len(cues) == 1
        assert cues[0].text == "hello there"
        assert cues[0].start_s == 0.0
        assert cues[0].end_s == 0.9

    def test_an_empty_word_list_is_no_cues_rather_than_an_error(self) -> None:
        assert cues_from_words([]) == []

    def test_a_word_whose_end_precedes_its_start_is_skipped(self) -> None:
        # Arrange — a transcriber fault, not a cut decision.
        words = [word("good", 0.0, 0.4), word("broken", 2.0, 1.0)]

        # Act
        cues = cues_from_words(words)

        # Assert
        assert len(cues) == 1
        assert cues[0].text == "good"

    def test_a_word_with_no_timing_is_skipped(self) -> None:
        # Arrange
        words = [word("good", 0.0, 0.4), {"text": "untimed"}]

        # Act
        cues = cues_from_words(words)

        # Assert
        assert [cue.text for cue in cues] == ["good"]

    def test_blank_text_does_not_create_a_cue(self) -> None:
        assert cues_from_words([word("   ", 0.0, 0.4)]) == []


class TestFillerDetection:
    @pytest.mark.parametrize(
        "text",
        ["um", "uh", "so", "yeah", "okay", "basically", "you know", "um, so yeah", "I mean"],
    )
    def test_a_cue_that_is_only_hesitation_is_filler(self, text: str) -> None:
        assert is_filler_only(text) is True

    @pytest.mark.parametrize(
        "text",
        [
            "so the arch matters most",
            "um, your weekly mileage is the thing",
            "basically everyone gets this wrong",
            "yeah we measure your gait for free",
        ],
    )
    def test_a_cue_that_merely_starts_with_filler_is_speech(self, text: str) -> None:
        # The distinction the whole module rests on: leading filler is not a
        # filler cue, and removing it would take the sentence with it.
        assert is_filler_only(text) is False


class TestDeadAir:
    def test_a_long_gap_becomes_a_dead_cut(self) -> None:
        # Arrange — 2.0s of silence between two sentences.
        cues = [Cue(0.0, 1.0, "the arch matters"), Cue(3.0, 4.0, "and the mileage")]

        # Act
        cuts = cuts_for(cues)

        # Assert
        assert len(cuts) == 1
        assert cuts[0].kind == "DEAD"

    def test_a_dead_cut_keeps_a_margin_at_both_ends(self) -> None:
        # Arrange
        cues = [Cue(0.0, 1.0, "the arch matters"), Cue(3.0, 4.0, "and the mileage")]

        # Act
        cut = cuts_for(cues, floor=0.4)[0]

        # Assert — half the floor stays either side, so the cut is strictly
        # inside the silence and can never clip a word.
        assert cut.start_s == pytest.approx(1.2)
        assert cut.end_s == pytest.approx(2.8)

    def test_a_gap_at_the_floor_is_left_alone(self) -> None:
        # Arrange — exactly the floor is not "longer than" it.
        cues = [Cue(0.0, 1.0, "the arch matters"), Cue(1.45, 2.0, "and mileage")]

        # Act / Assert
        assert cuts_for(cues, floor=0.45) == []

    def test_a_comfortable_pause_is_not_dead_air(self) -> None:
        cues = [Cue(0.0, 1.0, "the arch matters"), Cue(1.2, 2.0, "and mileage")]
        assert cuts_for(cues) == []


class TestRepeats:
    def test_a_restarted_sentence_cuts_the_abandoned_take(self) -> None:
        # Arrange — the same five-word opening, twice.
        cues = [
            Cue(0.0, 2.0, "most runners buy the wrong shoe because"),
            Cue(2.2, 4.5, "most runners buy the wrong shoe, shopping by brand"),
        ]

        # Act
        cuts = cuts_for(cues)

        # Assert — the FIRST take goes, not the second.
        repeats = [cut for cut in cuts if cut.kind == "REPEAT"]
        assert len(repeats) == 1
        assert repeats[0].start_s == 0.0
        assert repeats[0].end_s == 2.0

    def test_filler_between_the_two_takes_does_not_hide_the_restart(self) -> None:
        # Arrange — the case upstream's `previous_speech` exists for.
        cues = [
            Cue(0.0, 2.0, "most runners buy the wrong shoe because"),
            Cue(2.1, 2.4, "um"),
            Cue(2.5, 4.5, "most runners buy the wrong shoe, shopping by brand"),
        ]

        # Act
        cuts = cuts_for(cues)

        # Assert
        assert [cut.kind for cut in cuts if cut.kind == "REPEAT"] == ["REPEAT"]
        assert any(cut.kind == "FILLER" for cut in cuts)

    def test_two_different_sentences_are_not_a_restart(self) -> None:
        cues = [
            Cue(0.0, 2.0, "most runners buy the wrong shoe"),
            Cue(2.1, 4.0, "your arch is the thing that matters"),
        ]
        assert [cut for cut in cuts_for(cues) if cut.kind == "REPEAT"] == []

    def test_a_two_word_opening_is_too_short_to_judge(self) -> None:
        # Arrange — "it is" twice is a coincidence, not a retake.
        cues = [Cue(0.0, 1.0, "it is"), Cue(1.1, 2.0, "it is")]

        # Act / Assert
        assert [cut for cut in cuts_for(cues) if cut.kind == "REPEAT"] == []

    def test_the_same_take_is_only_cut_once(self) -> None:
        # Arrange — three attempts at the same opening.
        cues = [
            Cue(0.0, 1.0, "most runners buy the wrong shoe"),
            Cue(1.1, 2.0, "most runners buy the wrong shoe"),
            Cue(2.1, 3.0, "most runners buy the wrong shoe, by brand"),
        ]

        # Act
        repeats = [cut for cut in cuts_for(cues) if cut.kind == "REPEAT"]

        # Assert — each abandoned take cut once, never twice.
        assert len({(cut.start_s, cut.end_s) for cut in repeats}) == len(repeats)


class TestNeverCutsInsideSpeech:
    """The safety property. If one of these fails, nothing else matters."""

    def test_every_cut_on_a_realistic_timeline_is_safe(self) -> None:
        # Arrange — dead air, filler and a restart together.
        cues = [
            Cue(0.0, 2.0, "most runners buy the wrong shoe because"),
            Cue(2.1, 2.4, "um"),
            Cue(2.5, 4.5, "most runners buy the wrong shoe, shopping by brand"),
            Cue(8.0, 10.0, "your arch and your weekly mileage"),
        ]

        # Act
        cuts = cuts_for(cues)

        # Assert — raises if any cut lands inside speech.
        validate_cuts(cues, cuts)
        assert cuts

    def test_a_cut_overlapping_a_cue_is_refused(self) -> None:
        # Arrange — a hand-made bad cut, to prove the validator bites.
        cues = [Cue(0.0, 2.0, "most runners buy the wrong shoe")]
        bad = Cut("DEAD", 1.0, 1.5, "invented")

        # Act / Assert
        with pytest.raises(UnsafeCut, match="overlaps speech"):
            validate_cuts(cues, [bad])

    def test_a_filler_cut_that_is_not_a_whole_cue_is_refused(self) -> None:
        # Arrange
        cues = [Cue(0.0, 2.0, "most runners buy the wrong shoe")]
        bad = Cut("FILLER", 0.5, 1.0, "invented")

        # Act / Assert
        with pytest.raises(UnsafeCut, match="not a whole cue"):
            validate_cuts(cues, [bad])

    def test_a_dead_cut_touching_a_boundary_exactly_is_allowed(self) -> None:
        # Arrange — abutting is not overlapping.
        cues = [Cue(0.0, 1.0, "the arch matters"), Cue(3.0, 4.0, "and mileage")]
        touching = Cut("DEAD", 1.0, 3.0, "exact")

        # Act / Assert — no raise.
        validate_cuts(cues, [touching])


class TestEditDecisionList:
    def test_the_edl_reports_what_it_removes_and_what_is_left(self) -> None:
        # Arrange — one 2s silence in a 4s clip.
        transcript = {
            "engine": "faster-whisper",
            "durationS": 4.0,
            "words": [
                word("the", 0.0, 0.3),
                word("arch", 0.4, 1.0),
                word("and", 3.0, 3.3),
                word("mileage", 3.4, 4.0),
            ],
        }

        # Act
        edl = edit_decision_list(transcript)

        # Assert
        assert edl["cues"] == 2
        assert edl["durationS"] == 4.0
        assert edl["removedS"] > 0
        assert edl["outDurationS"] == pytest.approx(4.0 - edl["removedS"])
        assert edl["engine"] == "faster-whisper"

    def test_a_clip_with_no_problems_proposes_nothing(self) -> None:
        # Arrange — continuous speech.
        transcript = {
            "durationS": 1.0,
            "words": [word("the", 0.0, 0.3), word("arch", 0.4, 1.0)],
        }

        # Act
        edl = edit_decision_list(transcript)

        # Assert
        assert edl["cuts"] == []
        assert edl["removedS"] == 0
        assert edl["outDurationS"] == 1.0

    def test_an_empty_transcript_is_an_empty_edl_rather_than_a_crash(self) -> None:
        edl = edit_decision_list({"words": []})
        assert edl["cuts"] == []
        assert edl["cues"] == 0

    def test_the_edl_validates_its_own_cuts_before_returning(self) -> None:
        # Arrange — a realistic clip; the call raises rather than returning
        # anything unsafe, so reaching the assert is the proof.
        transcript = {
            "durationS": 10.0,
            "words": [
                word("most", 0.0, 0.3),
                word("runners", 0.4, 1.0),
                word("um", 5.0, 5.2),
                word("your", 8.0, 8.3),
                word("arch", 8.4, 9.0),
            ],
        }

        # Act
        edl = edit_decision_list(transcript)

        # Assert
        assert all(cut["endS"] > cut["startS"] for cut in edl["cuts"])

    def test_cuts_come_back_in_timeline_order(self) -> None:
        # Arrange — several problems, out of discovery order.
        transcript = {
            "durationS": 20.0,
            "words": [
                word("most", 0.0, 0.3),
                word("runners", 0.4, 1.0),
                word("um", 5.0, 5.2),
                word("your", 10.0, 10.3),
                word("arch", 10.4, 11.0),
                word("so", 15.0, 15.2),
            ],
        }

        # Act
        starts = [cut["startS"] for cut in edit_decision_list(transcript)["cuts"]]

        # Assert
        assert starts == sorted(starts)
