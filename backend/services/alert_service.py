
import json
from pathlib import Path

import pandas as pd

from backend.config import DATA_DIR


PROCESSED_DATA_DIR = DATA_DIR / "processed"

ANOMALY_RESULTS_PATH = (
    PROCESSED_DATA_DIR
    / "vessel_anomaly_results.csv"
)

COLLISION_RESULTS_PATH = (
    PROCESSED_DATA_DIR
    / "collision_risk_results.csv"
)


def read_results(
    file_path: Path
) -> pd.DataFrame | None:
    if not file_path.exists():
        return None

    return pd.read_csv(file_path)


def convert_records(
    dataframe: pd.DataFrame
) -> list[dict]:
    return json.loads(
        dataframe.to_json(
            orient="records",
            date_format="iso"
        )
    )


def format_timestamps(
    dataframe: pd.DataFrame,
    column: str
) -> pd.Series:
    timestamps = pd.to_datetime(
        dataframe[column],
        errors="coerce",
        utc=True
    )

    return timestamps.dt.strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )


def get_anomaly_alerts() -> list[dict]:
    dataframe = read_results(
        ANOMALY_RESULTS_PATH
    )

    if dataframe is None or dataframe.empty:
        return []

    required_columns = {
        "vessel_id",
        "t",
        "lat",
        "lon",
        "anomaly_score",
        "is_anomaly"
    }

    if not required_columns.issubset(
        dataframe.columns
    ):
        raise ValueError(
            "Anomaly results contain missing columns"
        )

    dataframe["is_anomaly"] = (
        dataframe["is_anomaly"]
        .astype(str)
        .str.lower()
        .eq("true")
    )

    dataframe = dataframe.loc[
        dataframe["is_anomaly"]
    ].copy()

    if dataframe.empty:
        return []

    dataframe["timestamp"] = (
        format_timestamps(
            dataframe,
            "t"
        )
    )

    dataframe["anomaly_score"] = (
        pd.to_numeric(
            dataframe["anomaly_score"],
            errors="coerce"
        )
        .round(6)
    )

    dataframe["lat"] = pd.to_numeric(
        dataframe["lat"],
        errors="coerce"
    )

    dataframe["lon"] = pd.to_numeric(
        dataframe["lon"],
        errors="coerce"
    )

    records = convert_records(
        dataframe[
            [
                "vessel_id",
                "timestamp",
                "lat",
                "lon",
                "anomaly_score"
            ]
        ]
    )

    alerts = []

    for record in records:
        alerts.append(
            {
                "alert_id": (
                    "ANOM-"
                    + str(
                        len(alerts) + 1
                    )
                ),
                "alert_type": "anomaly",
                "severity": "Review",
                "title": (
                    "Unusual Vessel Movement"
                ),
                "description": (
                    "AIS movement identified as "
                    "statistically unusual by "
                    "the anomaly detection model."
                ),
                "timestamp": (
                    record["timestamp"]
                ),
                "vessel_ids": [
                    int(
                        record["vessel_id"]
                    )
                ],
                "latitude": (
                    record["lat"]
                ),
                "longitude": (
                    record["lon"]
                ),
                "anomaly_score": (
                    record["anomaly_score"]
                ),
                "collision_risk": None
            }
        )

    return alerts


def get_collision_alerts() -> list[dict]:
    dataframe = read_results(
        COLLISION_RESULTS_PATH
    )

    if dataframe is None or dataframe.empty:
        return []

    required_columns = {
        "proximity_event_id",
        "vessel_id1",
        "vessel_id2",
        "event_time",
        "current_distance_nm",
        "dcpa_nm",
        "tcpa_minutes",
        "risk_level",
        "risk_score"
    }

    if not required_columns.issubset(
        dataframe.columns
    ):
        raise ValueError(
            "Collision results contain missing columns"
        )

    dataframe = dataframe.loc[
        dataframe["risk_level"].isin(
            ["High", "Medium"]
        )
    ].copy()

    if dataframe.empty:
        return []

    dataframe["timestamp"] = (
        format_timestamps(
            dataframe,
            "event_time"
        )
    )

    numeric_columns = [
        "current_distance_nm",
        "dcpa_nm",
        "tcpa_minutes",
        "risk_score"
    ]

    for column in numeric_columns:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce"
        )

    records = convert_records(
        dataframe[
            [
                "proximity_event_id",
                "vessel_id1",
                "vessel_id2",
                "timestamp",
                "current_distance_nm",
                "dcpa_nm",
                "tcpa_minutes",
                "risk_level",
                "risk_score"
            ]
        ]
    )

    alerts = []

    for record in records:
        severity = record["risk_level"]

        alerts.append(
            {
                "alert_id": (
                    "COLL-"
                    + str(
                        record[
                            "proximity_event_id"
                        ]
                    )
                ),
                "alert_type": "collision",
                "severity": severity,
                "title": (
                    severity
                    + " Collision Risk"
                ),
                "description": (
                    "Potential vessel encounter "
                    "identified using closest "
                    "point of approach analysis."
                ),
                "timestamp": (
                    record["timestamp"]
                ),
                "vessel_ids": [
                    int(
                        record["vessel_id1"]
                    ),
                    int(
                        record["vessel_id2"]
                    )
                ],
                "latitude": None,
                "longitude": None,
                "anomaly_score": None,
                "collision_risk": {
                    "current_distance_nm": (
                        record[
                            "current_distance_nm"
                        ]
                    ),
                    "dcpa_nm": (
                        record["dcpa_nm"]
                    ),
                    "tcpa_minutes": (
                        record["tcpa_minutes"]
                    ),
                    "risk_score": (
                        record["risk_score"]
                    )
                }
            }
        )

    return alerts


def get_source_status() -> dict:
    return {
        "anomaly_results_available": (
            ANOMALY_RESULTS_PATH.exists()
        ),
        "collision_results_available": (
            COLLISION_RESULTS_PATH.exists()
        )
    }


def load_all_alerts() -> list[dict]:
    alerts = (
        get_anomaly_alerts()
        + get_collision_alerts()
    )

    alerts.sort(
        key=lambda alert: (
            alert["timestamp"] or ""
        ),
        reverse=True
    )

    return alerts


def get_alert_summary() -> dict:
    alerts = load_all_alerts()

    anomaly_count = sum(
        alert["alert_type"] == "anomaly"
        for alert in alerts
    )

    collision_count = sum(
        alert["alert_type"] == "collision"
        for alert in alerts
    )

    high_count = sum(
        alert["severity"] == "High"
        for alert in alerts
    )

    medium_count = sum(
        alert["severity"] == "Medium"
        for alert in alerts
    )

    review_count = sum(
        alert["severity"] == "Review"
        for alert in alerts
    )

    affected_vessels = set()

    for alert in alerts:
        affected_vessels.update(
            alert["vessel_ids"]
        )

    return {
        "total_alerts": len(alerts),
        "anomaly_alerts": anomaly_count,
        "collision_alerts": collision_count,
        "high_severity": high_count,
        "medium_severity": medium_count,
        "review_required": review_count,
        "affected_vessels": len(
            affected_vessels
        ),
        "source_status": (
            get_source_status()
        )
    }


def get_alert_list(
    limit: int = 50,
    alert_type: str | None = None,
    severity: str | None = None
) -> dict:
    alerts = load_all_alerts()

    if alert_type is not None:
        alerts = [
            alert
            for alert in alerts
            if alert["alert_type"] == alert_type
        ]

    if severity is not None:
        alerts = [
            alert
            for alert in alerts
            if alert["severity"] == severity
        ]

    return {
        "total": len(alerts),
        "returned": min(
            len(alerts),
            limit
        ),
        "source_status": (
            get_source_status()
        ),
        "alerts": alerts[:limit]
    }


def get_vessel_alerts(
    vessel_id: int
) -> dict:
    alerts = [
        alert
        for alert in load_all_alerts()
        if vessel_id in alert["vessel_ids"]
    ]

    return {
        "vessel_id": vessel_id,
        "total_alerts": len(alerts),
        "source_status": (
            get_source_status()
        ),
        "alerts": alerts
    }
