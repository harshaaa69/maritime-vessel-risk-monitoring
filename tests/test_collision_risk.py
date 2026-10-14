
import pytest

from backend.services.collision_risk import (
    calculate_cpa,
    calculate_distance_meters,
    calculate_relative_position,
    calculate_velocity,
    classify_collision_risk
)


def test_distance_same_location():
    distance = calculate_distance_meters(
        12.0,
        75.0,
        12.0,
        75.0
    )

    assert distance == pytest.approx(
        0.0,
        abs=0.001
    )


def test_distance_one_degree_latitude():
    distance = calculate_distance_meters(
        0.0,
        0.0,
        1.0,
        0.0
    )

    assert distance == pytest.approx(
        111195,
        rel=0.01
    )


def test_relative_position_same_location():
    x, y = calculate_relative_position(
        12.0,
        75.0,
        12.0,
        75.0
    )

    assert x == pytest.approx(0.0)
    assert y == pytest.approx(0.0)


def test_velocity_north():
    x, y = calculate_velocity(
        10.0,
        0.0
    )

    assert x == pytest.approx(
        0.0,
        abs=0.000001
    )

    assert y == pytest.approx(
        5.14444,
        rel=0.0001
    )


def test_velocity_east():
    x, y = calculate_velocity(
        10.0,
        90.0
    )

    assert x == pytest.approx(
        5.14444,
        rel=0.0001
    )

    assert y == pytest.approx(
        0.0,
        abs=0.000001
    )


def test_stationary_vessels():
    vessel1 = {
        "lat": 12.0,
        "lon": 75.0,
        "speed": 0.0,
        "course": 0.0
    }

    vessel2 = {
        "lat": 12.0,
        "lon": 75.01,
        "speed": 0.0,
        "course": 0.0
    }

    result = calculate_cpa(
        vessel1,
        vessel2
    )

    assert result["tcpa_minutes"] == 0.0

    assert result["dcpa_nm"] == pytest.approx(
        result["current_distance_nm"],
        abs=0.0001
    )


def test_head_on_approach():
    vessel1 = {
        "lat": 0.0,
        "lon": 0.0,
        "speed": 10.0,
        "course": 90.0
    }

    vessel2 = {
        "lat": 0.0,
        "lon": 0.02,
        "speed": 10.0,
        "course": 270.0
    }

    result = calculate_cpa(
        vessel1,
        vessel2
    )

    assert result["tcpa_minutes"] > 0

    assert result["dcpa_nm"] == pytest.approx(
        0.0,
        abs=0.01
    )


def test_parallel_vessels():
    vessel1 = {
        "lat": 0.0,
        "lon": 0.0,
        "speed": 10.0,
        "course": 90.0
    }

    vessel2 = {
        "lat": 0.01,
        "lon": 0.0,
        "speed": 10.0,
        "course": 90.0
    }

    result = calculate_cpa(
        vessel1,
        vessel2
    )

    assert result["tcpa_minutes"] == 0.0

    assert result["dcpa_nm"] == pytest.approx(
        result["current_distance_nm"],
        abs=0.0001
    )


def test_high_collision_risk():
    result = classify_collision_risk(
        current_distance_nm=1.0,
        dcpa_nm=0.2,
        tcpa_minutes=8.0
    )

    assert result["risk_level"] == "High"
    assert result["risk_score"] == 90


def test_medium_collision_risk():
    result = classify_collision_risk(
        current_distance_nm=2.0,
        dcpa_nm=0.8,
        tcpa_minutes=20.0
    )

    assert result["risk_level"] == "Medium"
    assert result["risk_score"] == 60


def test_low_collision_risk():
    result = classify_collision_risk(
        current_distance_nm=5.0,
        dcpa_nm=3.0,
        tcpa_minutes=45.0
    )

    assert result["risk_level"] == "Low"
    assert result["risk_score"] == 20


def test_past_closest_approach():
    result = classify_collision_risk(
        current_distance_nm=3.0,
        dcpa_nm=0.2,
        tcpa_minutes=-5.0
    )

    assert result["risk_level"] == "Low"
    assert result["risk_score"] == 10
