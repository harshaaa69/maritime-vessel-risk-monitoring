
import json
from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from backend.main import app
from backend.config import DATA_DIR


client = TestClient(app)

PROCESSED_DIR = DATA_DIR / "processed"

VESSEL_PATH = (
    PROCESSED_DIR / "processed_vessel_positions.csv"
)

ANOMALY_PATH = (
    PROCESSED_DIR / "vessel_anomaly_results.csv"
)

COLLISION_PATH = (
    PROCESSED_DIR / "collision_risk_results.csv"
)


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def print_section(title):
    print()
    print("=" * 65)
    print(title)
    print("=" * 65)


def inspect_datasets():
    print_section("DATASET VALIDATION")

    paths = {
        "AIS Positions": VESSEL_PATH,
        "Anomaly Results": ANOMALY_PATH,
        "Collision Results": COLLISION_PATH
    }

    dataframes = {}

    for name, path in paths.items():
        check(
            path.exists(),
            f"{name} file not found: {path}"
        )

        dataframe = pd.read_csv(path)

        check(
            not dataframe.empty,
            f"{name} file is empty"
        )

        dataframes[name] = dataframe

        print(
            f"{name}: {len(dataframe)} records"
        )

    vessels = dataframes["AIS Positions"]
    anomalies = dataframes["Anomaly Results"]
    collisions = dataframes["Collision Results"]

    check(
        "vessel_id" in vessels.columns,
        "AIS dataset is missing vessel_id"
    )

    unique_vessels = int(
        vessels["vessel_id"].nunique()
    )

    print(
        f"Unique vessels: {unique_vessels}"
    )

    check(
        len(vessels) == 28069,
        "Unexpected AIS record count"
    )

    check(
        unique_vessels == 474,
        "Unexpected unique vessel count"
    )

    check(
        len(anomalies) == len(vessels),
        "Anomaly and AIS record counts differ"
    )

    check(
        "is_anomaly" in anomalies.columns,
        "Anomaly flag column is missing"
    )

    anomaly_flags = (
        anomalies["is_anomaly"]
        .astype(str)
        .str.lower()
    )

    check(
        anomaly_flags.isin(
            ["true", "false"]
        ).all(),
        "Invalid anomaly flag values"
    )

    anomaly_count = int(
        anomaly_flags.eq("true").sum()
    )

    print(
        f"Detected anomalies: {anomaly_count}"
    )

    check(
        len(collisions) == 237,
        "Unexpected collision source count"
    )

    check(
        "assessment_status" in collisions.columns,
        "Collision assessment status is missing"
    )

    check(
        "risk_level" in collisions.columns,
        "Collision risk level is missing"
    )

    status_counts = (
        collisions["assessment_status"]
        .value_counts()
    )

    evaluated = int(
        status_counts.get("Evaluated", 0)
    )

    insufficient = int(
        status_counts.get(
            "Insufficient Data", 0
        )
    )

    print(
        f"Evaluated collision events: {evaluated}"
    )

    print(
        f"Insufficient data events: {insufficient}"
    )

    check(
        evaluated + insufficient == 237,
        "Collision status counts are inconsistent"
    )

    unevaluated = collisions.loc[
        collisions["assessment_status"]
        == "Insufficient Data"
    ]

    check(
        unevaluated["risk_level"].isna().all(),
        "Unevaluated events contain risk levels"
    )

    risk_counts = (
        collisions.loc[
            collisions["assessment_status"]
            == "Evaluated",
            "risk_level"
        ]
        .value_counts()
    )

    high = int(
        risk_counts.get("High", 0)
    )

    medium = int(
        risk_counts.get("Medium", 0)
    )

    low = int(
        risk_counts.get("Low", 0)
    )

    check(
        high + medium + low == evaluated,
        "Evaluated risk counts are inconsistent"
    )

    return {
        "positions": len(vessels),
        "vessels": unique_vessels,
        "anomalies": anomaly_count,
        "collision_events": len(collisions),
        "evaluated": evaluated,
        "insufficient": insufficient,
        "high": high,
        "medium": medium,
        "low": low
    }


def request_json(path, params=None):
    response = client.get(
        path,
        params=params
    )

    print(
        f"GET {response.request.url.path}"
        f" -> {response.status_code}"
    )

    check(
        response.status_code == 200,
        (
            f"Request failed: {path}\n"
            f"{response.text[:1000]}"
        )
    )

    data = response.json()

    check(
        isinstance(data, dict),
        f"Expected JSON object from {path}"
    )

    json.dumps(
        data,
        allow_nan=False
    )

    return data


def inspect_apis(expected):
    print_section("FASTAPI ENDPOINT VALIDATION")

    schema = request_json(
        "/openapi.json"
    )

    registered_paths = schema["paths"]

    requested_paths = [
        "/monitoring/summary",
        "/monitoring/vessels",
        "/alerts/summary",
        "/alerts/",
        "/collisions/summary"
    ]

    for path in requested_paths:
        check(
            path in registered_paths,
            f"Endpoint not registered: {path}"
        )

    monitoring = request_json(
        "/monitoring/summary"
    )

    print(
        "Monitoring summary:",
        json.dumps(monitoring, indent=2)[:1500]
    )

    vessel_list = request_json(
        "/monitoring/vessels",
        params={"limit": 5}
    )

    check(
        "vessels" in vessel_list,
        "Monitoring response has no vessels"
    )

    check(
        isinstance(vessel_list["vessels"], list),
        "Vessels must be a list"
    )

    check(
        len(vessel_list["vessels"]) > 0,
        "No vessel positions returned"
    )

    sample_vessel = vessel_list["vessels"][0]

    check(
        "vessel_id" in sample_vessel,
        "Vessel ID missing from response"
    )

    vessel_id = int(
        sample_vessel["vessel_id"]
    )

    trajectory_path = (
        f"/monitoring/vessels/"
        f"{vessel_id}/trajectory"
    )

    trajectory = request_json(
        trajectory_path
    )

    check(
        int(trajectory["vessel_id"]) == vessel_id,
        "Trajectory vessel ID mismatch"
    )

    check(
        len(trajectory["trajectory"]) > 0,
        "Trajectory contains no positions"
    )

    print(
        f"Sample vessel: {vessel_id}"
    )

    print(
        "Trajectory records:",
        len(trajectory["trajectory"])
    )

    collision = request_json(
        "/collisions/summary"
    )

    check(
        collision["source_events"]
        == expected["collision_events"],
        "Collision source count mismatch"
    )

    check(
        collision["evaluated_events"]
        == expected["evaluated"],
        "Evaluated event count mismatch"
    )

    check(
        collision["insufficient_data_events"]
        == expected["insufficient"],
        "Insufficient data count mismatch"
    )

    for field in [
        "high_risk",
        "medium_risk",
        "low_risk"
    ]:
        key = field.replace("_risk", "")

        check(
            collision[field] == expected[key],
            f"{field} mismatch"
        )

    print(
        "Collision summary:",
        json.dumps(
            {
                key: value
                for key, value in collision.items()
                if key != "events"
            },
            indent=2
        )
    )

    alert_summary = request_json(
        "/alerts/summary"
    )

    print(
        "Alert summary:",
        json.dumps(
            alert_summary,
            indent=2
        )[:1500]
    )

    check(
        alert_summary["anomaly_alerts"]
        == expected["anomalies"],
        "Anomaly alert count mismatch"
    )

    expected_collision_alerts = (
        expected["high"]
        + expected["medium"]
    )

    check(
        alert_summary["collision_alerts"]
        == expected_collision_alerts,
        "Collision alert count mismatch"
    )

    check(
        alert_summary["total_alerts"]
        == expected["anomalies"]
        + expected_collision_alerts,
        "Total alert count mismatch"
    )

    alert_list = request_json(
        "/alerts/",
        params={"limit": 5}
    )

    check(
        alert_list["total"]
        == alert_summary["total_alerts"],
        "Alert list and summary totals differ"
    )

    check(
        len(alert_list["alerts"]) <= 5,
        "Alert list exceeds requested limit"
    )

    vessel_alerts = request_json(
        f"/alerts/vessel/{vessel_id}"
    )

    print(
        "Sample vessel alert count:",
        vessel_alerts["total_alerts"]
    )

    return {
        "monitoring": monitoring,
        "collision": {
            key: value
            for key, value in collision.items()
            if key != "events"
        },
        "alerts": alert_summary
    }


def main():
    expected = inspect_datasets()

    results = inspect_apis(expected)

    print_section("FINAL RESULT")

    print(
        "All required dataset checks passed."
    )

    print(
        "All requested HTTP API checks passed."
    )

    print(
        "Collision and alert totals are consistent."
    )

    print(
        "SMOKE TEST PASSED"
    )


if __name__ == "__main__":
    main()
