"""English tests for the retention reader. Upstream ships none for this file."""

from __future__ import annotations

import pytest

from pipeline.retention import (
    RetentionPoint,
    analyse_retention,
    parse_retention_csv,
)


def curve(pairs: list[tuple[float, float]]) -> list[RetentionPoint]:
    return [RetentionPoint(a, b) for a, b in pairs]


#: A plausible export: a steep opening loss, a cliff at 60s, a gentle slide.
REALISTIC = curve(
    [(0, 100), (10, 88), (20, 80), (30, 76), (40, 74), (50, 72), (60, 60), (70, 58), (80, 56)]
)


class TestParsing:
    def test_a_studio_export_with_a_header_row_parses(self) -> None:
        # Arrange — the header yields no numbers and drops out by itself.
        text = "Video position (%),Audience watch ratio (%)\n0,100\n10,88\n20,80\n"

        # Act
        points = parse_retention_csv(text)

        # Assert
        assert len(points) == 3
        assert points[0] == RetentionPoint(0.0, 100.0)

    def test_percent_signs_are_stripped(self) -> None:
        # Arrange
        text = "0,100%\n10,88%\n20,80%\n"

        # Act
        points = parse_retention_csv(text)

        # Assert
        assert points[0].percent == 100.0
        assert points[-1] == RetentionPoint(20.0, 80.0)

    def test_a_quoted_thousands_separator_is_read_as_one_number(self) -> None:
        # Arrange — a long video's seconds axis. The quoting matters: unquoted,
        # `1,000` is two CSV cells and no parser could know otherwise, which is
        # why the separator is only stripped *within* a field.
        text = '0,100\n500,70\n"1,000",60\n'

        # Act
        points = parse_retention_csv(text)

        # Assert
        assert points[-1] == RetentionPoint(1000.0, 60.0)

    def test_a_localised_header_does_not_break_it(self) -> None:
        # Arrange — Studio's headings are localised and have changed.
        text = "Posición,Ratio\n0,100\n10,88\n20,80\n"

        # Act / Assert
        assert len(parse_retention_csv(text)) == 3

    def test_rows_with_one_number_are_ignored(self) -> None:
        assert parse_retention_csv("0\n10,88\n") == [RetentionPoint(10.0, 88.0)]

    def test_an_empty_file_is_no_points_rather_than_an_error(self) -> None:
        assert parse_retention_csv("") == []


class TestAnalysis:
    def test_too_few_points_refuses_rather_than_guessing(self) -> None:
        # Arrange — four points cannot describe a curve.
        with pytest.raises(ValueError, match="at least 8 points"):
            analyse_retention(curve([(0, 100), (1, 90), (2, 80), (3, 70)]))

    def test_the_hook_leak_is_the_opening_loss(self) -> None:
        # Act — percent axis, no duration, so the opening is the first 10%.
        result = analyse_retention(REALISTIC)

        # Assert — 100 down to 88 inside the first 10%.
        assert result["hookLeakPct"] == pytest.approx(12.0)
        assert result["hookVerdict"] == "healthy"

    def test_a_severe_opening_loss_is_called_severe(self) -> None:
        # Arrange — half the audience gone immediately.
        steep = curve(
            [(0, 100), (5, 50), (10, 45), (20, 42), (30, 40), (40, 38), (50, 36), (60, 35)]
        )

        # Act / Assert
        assert analyse_retention(steep)["hookVerdict"] == "severe"

    def test_the_verdict_says_it_is_a_rule_of_thumb(self) -> None:
        # Non-negotiable 7: no invented benchmark presented as a standard.
        result = analyse_retention(REALISTIC)
        assert "rule of thumb" in result["hookVerdictBasis"]

    def test_a_steep_single_drop_is_reported_as_a_cliff(self) -> None:
        # Act
        cliffs = analyse_retention(REALISTIC)["cliffs"]

        # Assert — the 72 → 60 fall between 50 and 60.
        assert any(cliff["fromPosition"] == 50 and cliff["lostPct"] == pytest.approx(12.0)
                   for cliff in cliffs)

    def test_a_smooth_curve_reports_no_cliffs(self) -> None:
        # Arrange — a gentle, even decline.
        smooth = curve([(i * 10, 100 - i * 0.5) for i in range(10)])

        # Act / Assert
        assert analyse_retention(smooth)["cliffs"] == []

    def test_a_percent_axis_without_a_duration_gives_no_seconds(self) -> None:
        # Act
        cliffs = analyse_retention(REALISTIC)["cliffs"]

        # Assert — a position in percent is not silently called a timestamp.
        assert all(cliff["atSeconds"] is None for cliff in cliffs)

    def test_a_duration_turns_a_percent_axis_back_into_seconds(self) -> None:
        # Act — 50% of a 200s video is 100s.
        cliffs = analyse_retention(REALISTIC, duration_s=200.0)["cliffs"]

        # Assert
        assert any(cliff["atSeconds"] == pytest.approx(100.0) for cliff in cliffs)

    def test_a_seconds_axis_is_detected_and_reported_as_such(self) -> None:
        # Arrange — positions beyond 100 can only be seconds.
        seconds = curve(
            [(0, 100), (30, 80), (60, 70), (90, 65), (120, 60), (150, 58), (180, 55), (210, 52)]
        )

        # Act
        result = analyse_retention(seconds)

        # Assert
        assert result["axis"] == "seconds"
        assert all(cliff["atSeconds"] is not None for cliff in result["cliffs"])

    def test_the_slide_measures_the_middle_not_the_opening(self) -> None:
        # Arrange — a brutal opening then a perfectly flat middle.
        flat_middle = curve(
            [(0, 100), (5, 60), (20, 60), (40, 60), (60, 60), (80, 60), (90, 60), (100, 60)]
        )

        # Act
        result = analyse_retention(flat_middle)

        # Assert — the opening collapse must not be counted as slide.
        assert result["slidePerUnit"] == pytest.approx(0.0)
        assert result["hookLeakPct"] == pytest.approx(40.0)
