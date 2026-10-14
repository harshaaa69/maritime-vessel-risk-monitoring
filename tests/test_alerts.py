
from backend.services import alert_service


SAMPLE_ALERTS = [
    {
        "alert_id": "ANOM-1",
        "alert_type": "anomaly",
        "severity": "Review",
        "title": "Unusual Vessel Movement",
        "description": "Unusual AIS movement.",
        "timestamp": "2026-01-01T10:00:00Z",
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
        "timestamp": "2026-01-01T11:00:00Z",
        "vessel_ids": [101, 102],
        "latitude": None,
        "longitude": None,
        "anomaly_score": None,
        "collision_risk": {
            "current_distance_nm": 1.2,
            "dcpa_nm": 0.2,
            "tcpa_minutes": 8.0,
            "risk_score": 90
        }
    },
    {
        "alert_id": "COLL-2",
        "alert_type": "collision",
        "severity": "Medium",
        "title": "Medium Collision Risk",
        "description": "Potential close encounter.",
        "timestamp": "2026-01-01T12:00:00Z",
        "vessel_ids": [103, 104],
        "latitude": None,
        "longitude": None,
        "anomaly_score": None,
        "collision_risk": {
            "current_distance_nm": 2.0,
            "dcpa_nm": 0.8,
            "tcpa_minutes": 20.0,
            "risk_score": 60
        }
    }
]


def test_alert_summary(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_alert_summary()

    assert result["total_alerts"] == 3
    assert result["anomaly_alerts"] == 1
    assert result["collision_alerts"] == 2
    assert result["high_severity"] == 1
    assert result["medium_severity"] == 1
    assert result["review_required"] == 1
    assert result["affected_vessels"] == 4


def test_alert_filter_by_type(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_alert_list(
        alert_type="collision"
    )

    assert result["total"] == 2

    assert all(
        alert["alert_type"] == "collision"
        for alert in result["alerts"]
    )


def test_alert_filter_by_severity(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_alert_list(
        severity="High"
    )

    assert result["total"] == 1
    assert result["alerts"][0]["severity"] == "High"


def test_alert_limit(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_alert_list(
        limit=2
    )

    assert result["total"] == 3
    assert result["returned"] == 2
    assert len(result["alerts"]) == 2


def test_vessel_alerts(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_vessel_alerts(
        vessel_id=101
    )

    assert result["total_alerts"] == 2

    assert all(
        101 in alert["vessel_ids"]
        for alert in result["alerts"]
    )


def test_unknown_vessel_alerts(monkeypatch):
    monkeypatch.setattr(
        alert_service,
        "load_all_alerts",
        lambda: SAMPLE_ALERTS
    )

    result = alert_service.get_vessel_alerts(
        vessel_id=999
    )

    assert result["total_alerts"] == 0
    assert result["alerts"] == []


def test_alert_source_status():
    result = alert_service.get_source_status()

    assert isinstance(
        result["anomaly_results_available"],
        bool
    )

    assert isinstance(
        result["collision_results_available"],
        bool
    )
