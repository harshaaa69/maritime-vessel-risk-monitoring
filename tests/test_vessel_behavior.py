
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.routes.behavior import get_behavior_analysis
from backend.services.vessel_behavior import (
    angle_difference,
    bearing_degrees,
    cross_track_distance_km,
    detect_movement_deviations,
    detect_prolonged_stops,
    haversine_km,
    load_behavior_data,
)


client = TestClient(app)


def test_haversine_same_position():
    assert haversine_km(37.0, 25.0, 37.0, 25.0) == pytest.approx(0)


def test_haversine_known_distance():
    distance = haversine_km(0, 0, 0, 1)
    assert distance == pytest.approx(111.195, abs=0.01)


def test_bearing_north():
    assert bearing_degrees(0, 0, 1, 0) == pytest.approx(0)


def test_bearing_east():
    assert bearing_degrees(0, 0, 0, 1) == pytest.approx(90)


def test_angle_difference_wraparound():
    assert angle_difference(350, 10) == pytest.approx(20)
    assert angle_difference(10, 350) == pytest.approx(20)


def test_cross_track_distance_on_reference():
    start = {"lat": 0.0, "lon": 0.0}
    end = {"lat": 0.0, "lon": 1.0}
    point = {"lat": 0.0, "lon": 2.0}

    assert cross_track_distance_km(
        start, end, point
    ) == pytest.approx(0, abs=0.001)


def test_cross_track_distance_deviation():
    start = {"lat": 0.0, "lon": 0.0}
    end = {"lat": 0.0, "lon": 1.0}
    point = {"lat": 1.0, "lon": 1.0}

    assert cross_track_distance_km(
        start, end, point
    ) == pytest.approx(111.195, abs=0.1)


def test_stopping_detection_synthetic():
    import pandas as pd

    dataframe = pd.DataFrame(
        [
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:00:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 0.2,
                "course": 0.0,
            },
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:08:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 0.2,
                "course": 0.0,
            },
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:16:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 0.2,
                "course": 0.0,
            },
        ]
    )

    events = detect_prolonged_stops(dataframe)

    assert len(events) == 1
    assert events[0]["vessel_id"] == 1
    assert events[0]["observed_duration_minutes"] == 16


def test_stopping_detection_rejects_large_gap():
    import pandas as pd

    dataframe = pd.DataFrame(
        [
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:00:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 0.1,
                "course": 0.0,
            },
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:20:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 0.1,
                "course": 0.0,
            },
        ]
    )

    assert detect_prolonged_stops(dataframe) == []


def test_movement_deviation_synthetic():
    import pandas as pd

    dataframe = pd.DataFrame(
        [
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:00:00Z"),
                "lat": 37.0,
                "lon": 25.0,
                "speed": 12.0,
                "course": 90.0,
            },
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:05:00Z"),
                "lat": 37.0,
                "lon": 25.01,
                "speed": 12.0,
                "course": 90.0,
            },
            {
                "vessel_id": 1,
                "t": pd.Timestamp("2026-01-01T10:10:00Z"),
                "lat": 37.01,
                "lon": 25.01,
                "speed": 12.0,
                "course": 0.0,
            },
        ]
    )

    events = detect_movement_deviations(dataframe)

    assert len(events) == 1
    assert events[0]["bearing_change_degrees"] > 80
    assert events[0]["cross_track_distance_km"] > 0.5


def test_real_dataset_loaded():
    dataframe, input_count = load_behavior_data()

    assert input_count == 28069
    assert len(dataframe) == 28047
    assert dataframe["vessel_id"].nunique() == 474


def test_behavior_summary_api():
    response = client.get("/behavior/summary")

    assert response.status_code == 200

    data = response.json()

    assert data["valid_records"] == 28047
    assert data["unique_vessels"] == 474
    assert data["movement_deviation_events"] == 95
    assert data["prolonged_stop_events"] == 0


def test_existing_vessel_behavior_api():
    response = client.get("/behavior/vessels/121")

    assert response.status_code == 200

    data = response.json()

    assert data["vessel_id"] == 121
    assert data["movement_deviation_events"] >= 1
    assert len(data["deviation_events"]) >= 1


def test_unknown_vessel_returns_404():
    response = client.get("/behavior/vessels/999999")

    assert response.status_code == 404


def test_invalid_vessel_returns_422():
    response = client.get("/behavior/vessels/0")

    assert response.status_code == 422


def test_invalid_summary_limit_returns_422():
    response = client.get("/behavior/summary?limit=0")

    assert response.status_code == 422


def test_behavior_cache():
    get_behavior_analysis.cache_clear()

    first = get_behavior_analysis()
    second = get_behavior_analysis()

    assert first is second
    assert get_behavior_analysis.cache_info().hits >= 1


def test_existing_monitoring_endpoint():
    response = client.get("/monitoring/summary")

    assert response.status_code == 200


def test_existing_prediction_endpoint():
    response = client.get("/predictions/vessels/11")

    assert response.status_code == 200
