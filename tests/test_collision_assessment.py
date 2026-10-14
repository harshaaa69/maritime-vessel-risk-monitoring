
import pandas as pd
import pytest

from backend.services import collision_risk
from backend.services.ais_preprocessor import (
    parse_ais_timestamps
)


def make_vessel_data():
    return pd.DataFrame(
        [
            {
                "vessel_id": 101,
                "t": pd.Timestamp(
                    "2023-02-09T10:00:00Z"
                ),
                "lat": 12.0,
                "lon": 75.0,
                "speed": 10.0,
                "course": 90.0
            },
            {
                "vessel_id": 102,
                "t": pd.Timestamp(
                    "2023-02-09T10:00:00Z"
                ),
                "lat": 12.0,
                "lon": 75.01,
                "speed": 10.0,
                "course": 270.0
            },
            {
                "vessel_id": 103,
                "t": pd.Timestamp(
                    "2023-02-09T09:55:00Z"
                ),
                "lat": 12.01,
                "lon": 75.0,
                "speed": 8.0,
                "course": 180.0
            }
        ]
    )


def test_unix_milliseconds_are_parsed_correctly():
    values = pd.Series(
        [1675974381499]
    )

    result = parse_ais_timestamps(values)

    assert result.iloc[0] == pd.Timestamp(
        "2023-02-09T20:26:21.499Z"
    )


def test_valid_synchronized_position():
    vessels = make_vessel_data()

    result = collision_risk.find_vessel_observation(
        vessels,
        101,
        pd.Timestamp("2023-02-09T10:00:00Z")
    )

    assert result["position"] is not None
    assert result["time_gap_minutes"] == 0
    assert result["reason"] is None


def test_stale_position_is_rejected():
    vessels = make_vessel_data()

    result = collision_risk.find_vessel_observation(
        vessels,
        103,
        pd.Timestamp("2023-02-09T10:00:00Z")
    )

    assert result["position"] is None
    assert result["time_gap_minutes"] == 5.0
    assert (
        result["reason"]
        == "AIS observation outside time tolerance"
    )


def test_missing_vessel_is_rejected():
    vessels = make_vessel_data()

    result = collision_risk.find_vessel_observation(
        vessels,
        999,
        pd.Timestamp("2023-02-09T10:00:00Z")
    )

    assert result["position"] is None
    assert result["time_gap_minutes"] is None


def test_invalid_navigation_data_is_rejected():
    vessels = make_vessel_data()

    vessels.loc[
        vessels["vessel_id"] == 101,
        "speed"
    ] = -5.0

    result = collision_risk.find_vessel_observation(
        vessels,
        101,
        pd.Timestamp("2023-02-09T10:00:00Z")
    )

    assert result["position"] is None
    assert (
        result["reason"]
        == "Navigation values outside valid ranges"
    )


def test_all_events_are_preserved(
    monkeypatch,
    tmp_path
):
    vessels = make_vessel_data()

    events = pd.DataFrame(
        [
            {
                "proximity_event_id": 1,
                "vessel_id1": 101,
                "vessel_id2": 102,
                "t": pd.Timestamp(
                    "2023-02-09T10:00:00Z"
                )
            },
            {
                "proximity_event_id": 2,
                "vessel_id1": 103,
                "vessel_id2": 102,
                "t": pd.Timestamp(
                    "2023-02-09T10:00:00Z"
                )
            }
        ]
    )

    monkeypatch.setattr(
        collision_risk,
        "load_collision_datasets",
        lambda: (vessels, events)
    )

    output_path = (
        tmp_path / "collision_risk_results.csv"
    )

    monkeypatch.setattr(
        collision_risk,
        "COLLISION_RESULTS_PATH",
        output_path
    )

    result = (
        collision_risk.analyze_proximity_events()
    )

    saved = pd.read_csv(output_path)

    assert result["source_events"] == 2
    assert result["evaluated_events"] == 1
    assert result["insufficient_data_events"] == 1

    assert len(saved) == 2

    assert set(saved["assessment_status"]) == {
        "Evaluated",
        "Insufficient Data"
    }

    insufficient = saved.loc[
        saved["assessment_status"]
        == "Insufficient Data"
    ]

    assert insufficient["risk_level"].isna().all()
    assert insufficient["risk_score"].isna().all()

    assert (
        insufficient.iloc[0][
            "time_gap_vessel1_minutes"
        ]
        == pytest.approx(5.0)
    )
