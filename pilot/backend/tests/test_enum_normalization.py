"""Regression tests for pilot enum normalization (combined Telugu/English labels)."""
from __future__ import annotations

from app.config import normalize_enum_value


def test_combined_telugu_english_activity_maps_to_canonical_values() -> None:
    value = normalize_enum_value("activity_type", "హెల్త్ చెక్ అండ్ న్యూట్రిషన్")
    assert value == ["health_check", "nutrition"]


def test_comma_separated_activity_maps_to_canonical_values() -> None:
    value = normalize_enum_value("activity_type", "health_check, nutrition")
    assert value == ["health_check", "nutrition"]


def test_unknown_enum_value_is_preserved_for_validation() -> None:
    value = normalize_enum_value("activity_type", "ఆటలు")
    assert value == ["ఆటలు"]
