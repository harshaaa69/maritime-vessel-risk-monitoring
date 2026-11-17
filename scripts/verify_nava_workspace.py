
import argparse
import sys
from typing import Any, Literal, overload

from fastapi.testclient import TestClient

from backend.main import app


DEFAULT_DATASET_ID = "812c3389-261a-49b4-8422-626c80387a54"

JsonObject = dict[str, Any]


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def print_result(name: str, details: str) -> None:
    print(f"[PASS] {name}: {details}")


@overload
def get_json(
    client: TestClient,
    path: str,
    required: Literal[True] = True,
) -> JsonObject:
    ...


@overload
def get_json(
    client: TestClient,
    path: str,
    required: Literal[False],
) -> JsonObject | None:
    ...


def get_json(
    client: TestClient,
    path: str,
    required: bool = True,
) -> JsonObject | None:
    response = client.get(path)

    if response.status_code == 404 and not required:
        return None

    if response.status_code != 200:
        raise AssertionError(
            f"{path} returned HTTP {response.status_code}: "
            f"{response.text[:500]}"
        )

    result: Any = response.json()

    if not isinstance(result, dict):
        raise AssertionError(
            f"{path} did not return a JSON object."
        )

    return result


def verify_dataset(
    client: TestClient,
    dataset_id: str,
) -> JsonObject:
    dataset_list = get_json(
        client,
        "/workspace/datasets",
    )

    datasets = dataset_list.get("datasets")

    check(
        isinstance(datasets, list),
        "Dataset list is missing or invalid.",
    )

    if not isinstance(datasets, list):
        raise AssertionError(
            "Dataset list must contain an array."
        )

    dataset = next(
        (
            item
            for item in datasets
            if isinstance(item, dict)
            and item.get("dataset_id") == dataset_id
        ),
        None,
    )

    check(
        dataset is not None,
        "Selected dataset was not found in the workspace library.",
    )

    details = get_json(
        client,
        f"/workspace/datasets/{dataset_id}",
    )

    check(
        details.get("dataset_id") == dataset_id,
        "Dataset detail ID does not match.",
    )

    validation = details.get("validation", {})

    check(
        isinstance(validation, dict),
        "Dataset validation information is missing.",
    )

    check(
        validation.get("valid_rows", 0) > 0,
        "Dataset contains no validated records.",
    )

    check(
        validation.get("unique_vessels", 0) > 0,
        "Dataset contains no valid vessels.",
    )

    print_result(
        "Dataset validation",
        (
            f"{validation['valid_rows']} valid rows, "
            f"{validation['unique_vessels']} vessels"
        ),
    )

    return details


def verify_trajectory(
    client: TestClient,
    dataset_id: str,
) -> None:
    base = f"/workspace/datasets/{dataset_id}"

    listing = get_json(
        client,
        f"{base}/vessels?limit=1000",
    )

    vessels = listing.get("vessels", [])

    check(
        isinstance(vessels, list) and len(vessels) > 0,
        "Vessel directory is empty.",
    )

    if not isinstance(vessels, list) or not vessels:
        raise AssertionError(
            "Vessel directory contains no vessels."
        )

    vessel_id = vessels[0]["vessel_id"]

    trajectory = get_json(
        client,
        f"{base}/vessels/{vessel_id}/trajectory?limit=500",
    )

    prediction = get_json(
        client,
        (
            f"{base}/vessels/{vessel_id}/prediction"
            "?horizon_minutes=15&step_minutes=5"
        ),
    )

    check(
        trajectory.get("vessel_id") == vessel_id,
        "Trajectory vessel ID mismatch.",
    )

    check(
        prediction.get("vessel_id") == vessel_id,
        "Prediction vessel ID mismatch.",
    )

    positions = trajectory.get("trajectory", [])
    forecasts = prediction.get("predictions", [])

    check(
        isinstance(positions, list) and len(positions) > 0,
        "No historical trajectory positions returned.",
    )

    check(
        isinstance(forecasts, list),
        "Prediction response is missing forecast positions.",
    )

    if not isinstance(positions, list):
        raise AssertionError(
            "Invalid historical position list."
        )

    if not isinstance(forecasts, list):
        raise AssertionError(
            "Invalid prediction list."
        )

    horizons = [
        point["minutes_ahead"]
        for point in forecasts
    ]

    check(
        horizons == [5, 10, 15],
        f"Unexpected prediction horizons: {horizons}",
    )

    for point in forecasts:
        latitude = point["latitude"]
        longitude = point["longitude"]

        check(
            -90 <= latitude <= 90,
            "Prediction has an invalid latitude.",
        )

        check(
            -180 <= longitude <= 180,
            "Prediction has an invalid longitude.",
        )

    print_result(
        "Trajectory prediction",
        (
            f"Vessel {vessel_id}, "
            f"{len(positions)} historical positions, "
            "5/10/15-minute forecasts"
        ),
    )


def verify_behaviour(
    client: TestClient,
    dataset_id: str,
) -> bool:
    result = get_json(
        client,
        f"/workspace/datasets/{dataset_id}/analysis",
        required=False,
    )

    if result is None:
        print(
            "[SKIP] Behaviour analysis: no saved results"
        )
        return False

    check(
        result.get("dataset_id") == dataset_id,
        "Behaviour dataset ID mismatch.",
    )

    summary = result.get("summary", {})
    deviations = result.get("deviation_events", [])
    stops = result.get("stop_events", [])

    check(
        summary.get("movement_deviation_events", -1)
        == len(deviations),
        "Behaviour movement deviation count mismatch.",
    )

    check(
        summary.get("prolonged_stop_events", -1)
        == len(stops),
        "Behaviour prolonged stop count mismatch.",
    )

    print_result(
        "Behaviour analysis",
        (
            f"{len(deviations)} deviations, "
            f"{len(stops)} prolonged stops"
        ),
    )

    return True


def verify_anomalies(
    client: TestClient,
    dataset_id: str,
) -> bool:
    result = get_json(
        client,
        f"/workspace/datasets/{dataset_id}/anomalies",
        required=False,
    )

    if result is None:
        print(
            "[SKIP] Anomaly detection: no saved results"
        )
        return False

    check(
        result.get("dataset_id") == dataset_id,
        "Anomaly dataset ID mismatch.",
    )

    summary = result.get("summary", {})

    total = summary.get("total_records", 0)
    normal = summary.get("normal_records", 0)
    anomalous = summary.get("anomaly_records", 0)

    check(
        total == normal + anomalous,
        "Normal and anomalous counts do not equal total records.",
    )

    top_anomalies = result.get(
        "top_anomalies", []
    )

    check(
        anomalous >= len(top_anomalies),
        "Returned anomalies exceed detected anomaly count.",
    )

    check(
        len(top_anomalies) <= 50,
        "Unexpected anomaly results limit.",
    )

    print_result(
        "Anomaly detection",
        (
            f"{total} scored records, "
            f"{anomalous} anomalies, "
            f"{len(top_anomalies)} returned"
        ),
    )

    return True


def verify_collisions(
    client: TestClient,
    dataset_id: str,
) -> bool:
    result = get_json(
        client,
        f"/workspace/datasets/{dataset_id}/collisions",
        required=False,
    )

    if result is None:
        print(
            "[SKIP] Collision assessment: no saved results"
        )
        return False

    check(
        result.get("dataset_id") == dataset_id,
        "Collision dataset ID mismatch.",
    )

    summary = result.get("summary", {})

    high = summary.get("high_risk", 0)
    medium = summary.get("medium_risk", 0)
    low = summary.get("low_risk", 0)
    evaluated = summary.get(
        "evaluated_encounters", 0
    )

    check(
        high + medium + low == evaluated,
        "Collision risk categories do not equal evaluated encounters.",
    )

    check(
        summary.get("discovered_encounters")
        == evaluated,
        "Discovered and evaluated encounter counts differ.",
    )

    top_encounters = result.get(
        "top_encounters", []
    )

    check(
        len(top_encounters) <= 50,
        "Unexpected collision results limit.",
    )

    configuration = result.get(
        "configuration", {}
    )

    check(
        configuration.get("time_tolerance_seconds")
        == 60,
        "Collision time tolerance is not 60 seconds.",
    )

    check(
        configuration.get("encounter_radius_nm")
        == 2.0,
        "Collision radius is not 2 nautical miles.",
    )

    for event in top_encounters:
        check(
            0 <= event["time_gap_seconds"] <= 60,
            "Returned encounter exceeds time tolerance.",
        )

        check(
            event["risk_level"]
            in {"High", "Medium", "Low"},
            "Invalid collision risk classification.",
        )

    print_result(
        "Collision assessment",
        (
            f"{evaluated} encounters, "
            f"{high} High, "
            f"{medium} Medium, "
            f"{low} Low"
        ),
    )

    return True


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Verify saved NAVA workspace analysis results."
        )
    )

    parser.add_argument(
        "--dataset-id",
        default=DEFAULT_DATASET_ID,
    )

    args = parser.parse_args()

    print()
    print(
        "NAVA END-TO-END WORKSPACE VERIFICATION"
    )
    print("--------------------------------------")
    print(f"Dataset: {args.dataset_id}")
    print()

    with TestClient(app) as client:
        verify_dataset(
            client,
            args.dataset_id,
        )

        verify_trajectory(
            client,
            args.dataset_id,
        )

        results = {
            "behaviour": verify_behaviour(
                client,
                args.dataset_id,
            ),
            "anomalies": verify_anomalies(
                client,
                args.dataset_id,
            ),
            "collisions": verify_collisions(
                client,
                args.dataset_id,
            ),
        }

    print()
    print("Saved analysis coverage:")

    for name, available in results.items():
        status = (
            "Available"
            if available
            else "Not analysed"
        )

        print(f"  {name}: {status}")

    print()

    if all(results.values()):
        print(
            "NAVA WORKSPACE VERIFICATION PASSED"
        )
    else:
        print(
            "NAVA WORKSPACE CHECKS PASSED "
            "WITH MISSING SAVED ANALYSES"
        )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print()
        print(
            f"[FAIL] {type(error).__name__}: {error}"
        )
        sys.exit(1)
