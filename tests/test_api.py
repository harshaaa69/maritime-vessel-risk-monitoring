
from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert (
        response.json()["message"]
        == "Maritime Vessel Risk Monitoring API is running"
    )


def test_health_endpoint():
    response = client.get("/health/")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok"
    }


def test_openapi_schema():
    response = client.get("/openapi.json")

    assert response.status_code == 200

    data = response.json()

    assert (
        data["info"]["title"]
        == "Maritime Vessel Risk Monitoring System"
    )


def test_monitoring_routes_registered():
    response = client.get("/openapi.json")

    paths = response.json()["paths"]

    assert "/monitoring/summary" in paths
    assert "/monitoring/vessels" in paths
    assert (
        "/monitoring/vessels/{vessel_id}/trajectory"
        in paths
    )


def test_anomaly_routes_registered():
    response = client.get("/openapi.json")

    paths = response.json()["paths"]

    assert "/anomalies/train" in paths
    assert "/anomalies/summary" in paths
    assert "/anomalies/vessel/{vessel_id}" in paths


def test_collision_routes_registered():
    response = client.get("/openapi.json")

    paths = response.json()["paths"]

    assert "/collisions/summary" in paths
    assert "/collisions/analyze" in paths


def test_alert_routes_registered():
    response = client.get("/openapi.json")

    paths = response.json()["paths"]

    assert "/alerts/summary" in paths
    assert "/alerts/" in paths
    assert "/alerts/vessel/{vessel_id}" in paths


def test_monitoring_limit_validation():
    response = client.get(
        "/monitoring/vessels",
        params={
            "limit": 0
        }
    )

    assert response.status_code == 422


def test_alert_limit_validation():
    response = client.get(
        "/alerts/",
        params={
            "limit": 501
        }
    )

    assert response.status_code == 422


def test_alert_filter_validation():
    response = client.get(
        "/alerts/",
        params={
            "alert_type": "invalid"
        }
    )

    assert response.status_code == 422
