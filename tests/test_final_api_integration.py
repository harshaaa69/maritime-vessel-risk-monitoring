
from fastapi.testclient import TestClient

from backend.main import app
from backend.routes import alerts, collisions


client = TestClient(app)


SAMPLE_COLLISION_SUMMARY = {
    "total_events": 1,
    "source_events": 2,
    "evaluated_events": 1,
    "skipped_events": 1,
    "insufficient_data_events": 1,
    "high_risk": 1,
    "medium_risk": 0,
    "low_risk": 0,
    "results_file": "collision_risk_results.csv",
    "events": [
        {
            "proximity_event_id": 1,
            "vessel_id1": 101,
            "vessel_id2": 102,
            "assessment_status": "Evaluated",
            "risk_level": "High",
            "risk_score": 90
        }
    ]
}


SAMPLE_PAIR_ASSESSMENT = {
    "vessel_1": {
        "vessel_id": 101,
        "lat": 12.0,
        "lon": 75.0,
        "speed": 10.0,
        "course": 90.0
    },
    "vessel_2": {
        "vessel_id": 102,
        "lat": 12.0,
        "lon": 75.01,
        "speed": 10.0,
        "course": 270.0
    },
    "current_distance_nm": 0.587,
    "dcpa_nm": 0.0,
    "tcpa_minutes": 3.42,
    "motion_status": "Approaching",
    "relative_speed_mps": 10.2889,
    "risk_level": "High",
    "risk_score": 90,
    "reason": "Small predicted closest approach within 15 minutes."
}


SAMPLE_ALERTS = [
    {
        "alert_id": "ANOM-1",
        "alert_type": "anomaly",
        "severity": "Review",
        "title": "Unusual Vessel Movement",
        "description": "Unusual AIS movement.",
        "timestamp": "2023-02-09T10:00:00Z",
        "vessel_ids": [101],
        "latitude": 12.0,
        "longitude": 75.0,
        "anomaly_score": 0.15,
        "collision_risk": None
    },
    {
        "alert_id": "COLL-1",
        "alert_type": "collision",
        "severity": "High",
        "title": "High Collision Risk",
        "description": "Potential close encounter.",
        "timestamp": "2023-02-09T10:05:00Z",
        "vessel_ids": [101, 102],
        "latitude": None,
        "longitude": None,
        "anomaly_score": None,
        "collision_risk": {
            "current_distance_nm": 0.587,
            "dcpa_nm": 0.0,
            "tcpa_minutes": 3.42,
            "risk_score": 90
        }
    }
]


def sample_source_status():
    return {
        "anomaly_results_available": True,
        "collision_results_available": True
    }


def sample_alert_summary():
    return {
        "total_alerts": 2,
        "anomaly_alerts": 1,
        "collision_alerts": 1,
        "high_severity": 1,
        "medium_severity": 0,
        "review_required": 1,
        "affected_vessels": 2,
        "source_status": sample_source_status()
    }


def sample_alert_list(
    limit=50,
    alert_type=None,
    severity=None
):
    filtered = SAMPLE_ALERTS

    if alert_type is not None:
        filtered = [
            item
            for item in filtered
            if item["alert_type"] == alert_type
        ]

    if severity is not None:
        filtered = [
            item
            for item in filtered
            if item["severity"] == severity
        ]

    return {
        "total": len(filtered),
        "returned": min(len(filtered), limit),
        "source_status": sample_source_status(),
        "alerts": filtered[:limit]
    }


def sample_vessel_alerts(vessel_id):
    matched = [
        item
        for item in SAMPLE_ALERTS
        if vessel_id in item["vessel_ids"]
    ]

    return {
        "vessel_id": vessel_id,
        "total_alerts": len(matched),
        "source_status": sample_source_status(),
        "alerts": matched
    }


def test_collision_summary_api(monkeypatch):
    monkeypatch.setattr(
        collisions,
        "get_collision_results_summary",
        lambda: SAMPLE_COLLISION_SUMMARY
    )

    response = client.get("/collisions/summary")

    assert response.status_code == 200

    data = response.json()

    assert data["source_events"] == 2
    assert data["evaluated_events"] == 1
    assert data["insufficient_data_events"] == 1
    assert data["high_risk"] == 1
    assert data["low_risk"] == 0


def test_collision_processing_api(monkeypatch):
    monkeypatch.setattr(
        collisions,
        "analyze_proximity_events",
        lambda: SAMPLE_COLLISION_SUMMARY
    )

    response = client.post("/collisions/process")

    assert response.status_code == 200
    assert response.json()["source_events"] == 2
    assert response.json()["evaluated_events"] == 1


def test_collision_summary_does_not_reprocess(monkeypatch):
    monkeypatch.setattr(
        collisions,
        "get_collision_results_summary",
        lambda: SAMPLE_COLLISION_SUMMARY
    )

    def unexpected_processing():
        raise AssertionError(
            "GET summary must not reprocess collision data"
        )

    monkeypatch.setattr(
        collisions,
        "analyze_proximity_events",
        unexpected_processing
    )

    response = client.get("/collisions/summary")

    assert response.status_code == 200


def test_collision_pair_api(monkeypatch):
    def fake_analysis(
        vessel_id1,
        vessel_id2,
        event_time
    ):
        assert vessel_id1 == 101
        assert vessel_id2 == 102
        assert event_time.tzinfo is not None

        return SAMPLE_PAIR_ASSESSMENT

    monkeypatch.setattr(
        collisions,
        "analyze_collision_event",
        fake_analysis
    )

    response = client.get(
        "/collisions/analyze",
        params={
            "vessel_id1": 101,
            "vessel_id2": 102,
            "event_time": "2023-02-09T10:00:00Z"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["risk_level"] == "High"
    assert data["risk_score"] == 90
    assert data["motion_status"] == "Approaching"
    assert data["dcpa_nm"] == 0.0


def test_collision_pair_not_found(monkeypatch):
    monkeypatch.setattr(
        collisions,
        "analyze_collision_event",
        lambda **kwargs: None
    )

    response = client.get(
        "/collisions/analyze",
        params={
            "vessel_id1": 101,
            "vessel_id2": 999,
            "event_time": "2023-02-09T10:00:00Z"
        }
    )

    assert response.status_code == 404


def test_collision_pair_same_vessel():
    response = client.get(
        "/collisions/analyze",
        params={
            "vessel_id1": 101,
            "vessel_id2": 101,
            "event_time": "2023-02-09T10:00:00Z"
        }
    )

    assert response.status_code == 400


def test_collision_pair_requires_timestamp():
    response = client.get(
        "/collisions/analyze",
        params={
            "vessel_id1": 101,
            "vessel_id2": 102
        }
    )

    assert response.status_code == 422


def test_alert_summary_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_alert_summary",
        sample_alert_summary
    )

    response = client.get("/alerts/summary")

    assert response.status_code == 200

    data = response.json()

    assert data["total_alerts"] == 2
    assert data["anomaly_alerts"] == 1
    assert data["collision_alerts"] == 1
    assert data["high_severity"] == 1
    assert data["affected_vessels"] == 2


def test_alert_listing_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_alert_list",
        sample_alert_list
    )

    response = client.get("/alerts/")

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2
    assert len(data["alerts"]) == 2


def test_alert_filter_by_type_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_alert_list",
        sample_alert_list
    )

    response = client.get(
        "/alerts/",
        params={"alert_type": "collision"}
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert (
        response.json()["alerts"][0]["alert_type"]
        == "collision"
    )


def test_alert_filter_by_severity_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_alert_list",
        sample_alert_list
    )

    response = client.get(
        "/alerts/",
        params={"severity": "High"}
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert (
        response.json()["alerts"][0]["severity"]
        == "High"
    )


def test_alert_listing_limit_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_alert_list",
        sample_alert_list
    )

    response = client.get(
        "/alerts/",
        params={"limit": 1}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2
    assert data["returned"] == 1
    assert len(data["alerts"]) == 1


def test_vessel_specific_alerts_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_vessel_alerts",
        sample_vessel_alerts
    )

    response = client.get("/alerts/vessel/102")

    assert response.status_code == 200

    data = response.json()

    assert data["vessel_id"] == 102
    assert data["total_alerts"] == 1
    assert (
        data["alerts"][0]["alert_type"]
        == "collision"
    )


def test_unknown_vessel_alerts_api(monkeypatch):
    monkeypatch.setattr(
        alerts,
        "get_vessel_alerts",
        sample_vessel_alerts
    )

    response = client.get("/alerts/vessel/999")

    assert response.status_code == 200
    assert response.json()["total_alerts"] == 0
    assert response.json()["alerts"] == []


def test_collision_summary_missing_results(monkeypatch):
    def missing_results():
        raise FileNotFoundError(
            "Collision results are not available"
        )

    monkeypatch.setattr(
        collisions,
        "get_collision_results_summary",
        missing_results
    )

    response = client.get("/collisions/summary")

    assert response.status_code == 404


def test_collision_processing_missing_dataset(monkeypatch):
    def missing_dataset():
        raise FileNotFoundError(
            "Processed collision dataset missing"
        )

    monkeypatch.setattr(
        collisions,
        "analyze_proximity_events",
        missing_dataset
    )

    response = client.post("/collisions/process")

    assert response.status_code == 404
