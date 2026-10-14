
import pandas as pd
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import monitoring_service


client = TestClient(app)


def make_monitoring_data():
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
                "course": 90.0,
                "heading": 90.0
            },
            {
                "vessel_id": 101,
                "t": pd.Timestamp(
                    "2023-02-09T10:05:00Z"
                ),
                "lat": 12.01,
                "lon": 75.01,
                "speed": 12.0,
                "course": 95.0,
                "heading": 95.0
            },
            {
                "vessel_id": 102,
                "t": pd.Timestamp(
                    "2023-02-09T10:02:00Z"
                ),
                "lat": 13.0,
                "lon": 76.0,
                "speed": 8.0,
                "course": 180.0,
                "heading": 180.0
            }
        ]
    )


def test_monitoring_summary_api(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/summary"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_positions"] == 3
    assert data["unique_vessels"] == 2
    assert data["average_speed"] == 10.0
    assert data["maximum_speed"] == 12.0


def test_latest_vessel_positions_api(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/vessels"
    )

    assert response.status_code == 200

    vessels = response.json()["vessels"]

    assert len(vessels) == 2

    vessel_101 = next(
        vessel
        for vessel in vessels
        if vessel["vessel_id"] == 101
    )

    assert vessel_101["latitude"] == 12.01
    assert vessel_101["longitude"] == 75.01
    assert vessel_101["speed"] == 12.0


def test_latest_vessel_limit(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/vessels",
        params={"limit": 1}
    )

    assert response.status_code == 200
    assert len(response.json()["vessels"]) == 1


def test_vessel_trajectory_api(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/vessels/101/trajectory"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["vessel_id"] == 101
    assert data["total_positions"] == 2
    assert data["average_speed"] == 11.0
    assert data["maximum_speed"] == 12.0
    assert len(data["trajectory"]) == 2

    assert (
        data["trajectory"][0]["timestamp"]
        < data["trajectory"][1]["timestamp"]
    )


def test_unknown_vessel_returns_404(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/vessels/999/trajectory"
    )

    assert response.status_code == 404

    assert response.json()["detail"] == (
        "Vessel not found"
    )


def test_trajectory_limit(monkeypatch):
    monkeypatch.setattr(
        monitoring_service,
        "load_monitoring_data",
        make_monitoring_data
    )

    response = client.get(
        "/monitoring/vessels/101/trajectory",
        params={"limit": 1}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_positions"] == 1
    assert len(data["trajectory"]) == 1

    assert data["trajectory"][0]["speed"] == 12.0
