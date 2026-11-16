
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import workspace_analysis, workspace_dataset


SAMPLE_CSV = (
    "vessel_id,t,lat,lon,speed,course,heading\n"
    "111111111,2026-01-01T10:10:00Z,12.10,76.10,12,90,90\n"
    "111111111,2026-01-01T10:00:00Z,12.00,76.00,10,90,90\n"
    "111111111,2026-01-01T10:05:00Z,12.05,76.05,11,90,90\n"
    "222222222,2026-01-01T11:00:00Z,13.00,77.00,5,180,180\n"
    "222222222,2026-01-01T11:05:00Z,13.05,77.05,6,180,180\n"
)


@pytest.fixture
def workspace_client(tmp_path, monkeypatch):
    workspace_root = tmp_path / "workspaces"

    monkeypatch.setattr(
        workspace_dataset,
        "WORKSPACE_ROOT",
        workspace_root,
    )

    monkeypatch.setattr(
        workspace_analysis,
        "WORKSPACE_ROOT",
        workspace_root,
    )

    with TestClient(app) as client:
        response = client.post(
            "/workspace/datasets",
            content=SAMPLE_CSV.encode("utf-8"),
            headers={
                "Content-Type": "text/csv",
                "X-Filename": "prediction_test.csv",
            },
        )

        assert response.status_code == 201, response.text

        dataset = response.json()

        yield client, dataset["dataset_id"]


def test_workspace_dataset_upload(workspace_client):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
    )

    assert response.status_code == 200

    result = response.json()

    assert result["dataset_id"] == dataset_id
    assert result["validation"]["valid_rows"] == 5
    assert result["validation"]["invalid_rows"] == 0
    assert result["validation"]["unique_vessels"] == 2


def test_workspace_vessel_list(workspace_client):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}/vessels"
    )

    assert response.status_code == 200, response.text

    result = response.json()

    assert result["dataset_id"] == dataset_id
    assert result["total_vessels"] == 2
    assert result["returned_vessels"] == 2

    vessel_ids = [
        vessel["vessel_id"]
        for vessel in result["vessels"]
    ]

    assert vessel_ids == [
        111111111,
        222222222,
    ]


def test_workspace_vessel_list_limit(workspace_client):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}/vessels?limit=1"
    )

    assert response.status_code == 200

    result = response.json()

    assert result["total_vessels"] == 2
    assert result["returned_vessels"] == 1
    assert len(result["vessels"]) == 1


def test_workspace_trajectory_chronological_order(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/trajectory"
    )

    assert response.status_code == 200, response.text

    result = response.json()

    assert result["total_positions"] == 3
    assert result["returned_positions"] == 3

    timestamps = [
        position["timestamp"]
        for position in result["trajectory"]
    ]

    assert timestamps == sorted(timestamps)

    assert result["trajectory"][-1]["latitude"] == 12.10
    assert result["trajectory"][-1]["longitude"] == 76.10


def test_workspace_trajectory_limit(workspace_client):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/trajectory?limit=2"
    )

    assert response.status_code == 200

    result = response.json()

    assert result["total_positions"] == 3
    assert result["returned_positions"] == 2

    assert [
        point["latitude"]
        for point in result["trajectory"]
    ] == [12.05, 12.10]


def test_workspace_prediction_default_intervals(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/prediction"
    )

    assert response.status_code == 200, response.text

    result = response.json()

    assert result["dataset_id"] == dataset_id
    assert result["vessel_id"] == 111111111
    assert result["prediction_type"] == "baseline_forecast"

    assert result["method"] == "constant_velocity_geodesic"
    assert result["horizon_minutes"] == 15
    assert result["step_minutes"] == 5

    assert [
        point["minutes_ahead"]
        for point in result["predictions"]
    ] == [5, 10, 15]

    assert result["reference_position"]["latitude"] == 12.10
    assert result["reference_position"]["longitude"] == 76.10

    assert result["speed_knots"] == 12
    assert result["course_degrees"] == 90

    assert result["historical_positions_available"] == 3


def test_workspace_prediction_custom_intervals(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/prediction"
        "?horizon_minutes=20&step_minutes=10"
    )

    assert response.status_code == 200, response.text

    result = response.json()

    assert [
        point["minutes_ahead"]
        for point in result["predictions"]
    ] == [10, 20]


def test_workspace_prediction_reference_matches_history(
    workspace_client,
):
    client, dataset_id = workspace_client

    base = (
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111"
    )

    trajectory = client.get(
        f"{base}/trajectory"
    ).json()

    prediction = client.get(
        f"{base}/prediction"
    ).json()

    latest = trajectory["trajectory"][-1]

    assert prediction["reference_timestamp"] == latest["timestamp"]
    assert prediction["reference_position"]["latitude"] == latest[
        "latitude"
    ]
    assert prediction["reference_position"]["longitude"] == latest[
        "longitude"
    ]


def test_workspace_prediction_missing_vessel(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/999999999/prediction"
    )

    assert response.status_code == 404


def test_workspace_trajectory_missing_vessel(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/999999999/trajectory"
    )

    assert response.status_code == 404


def test_workspace_prediction_invalid_vessel(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/0/prediction"
    )

    assert response.status_code == 422


def test_workspace_prediction_invalid_intervals(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/prediction"
        "?horizon_minutes=5&step_minutes=10"
    )

    assert response.status_code == 422


def test_workspace_prediction_invalid_horizon(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/prediction"
        "?horizon_minutes=61"
    )

    assert response.status_code == 422


def test_workspace_prediction_missing_dataset(
    workspace_client,
):
    client, _ = workspace_client

    response = client.get(
        "/workspace/datasets/"
        "00000000-0000-4000-8000-000000000000"
        "/vessels/111111111/prediction"
    )

    assert response.status_code == 404


def test_workspace_vessel_limit_validation(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}/vessels?limit=0"
    )

    assert response.status_code == 422


def test_workspace_trajectory_limit_validation(
    workspace_client,
):
    client, dataset_id = workspace_client

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
        "/vessels/111111111/trajectory?limit=0"
    )

    assert response.status_code == 422
