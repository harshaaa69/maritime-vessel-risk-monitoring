
import json

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import (
    workspace_analysis,
    workspace_collision,
    workspace_dataset,
)


CLOSE_CSV = (
    "vessel_id,t,lat,lon,speed,course,heading\n"
    "111111111,2026-01-01T10:00:00Z,12.0000,76.0000,0,90,90\n"
    "222222222,2026-01-01T10:00:00Z,12.0005,76.0000,0,90,90\n"
    "111111111,2026-01-01T10:01:00Z,12.0000,76.0000,0,90,90\n"
    "222222222,2026-01-01T10:01:00Z,12.0005,76.0000,0,90,90\n"
    "333333333,2026-01-01T10:00:00Z,15.0000,79.0000,10,180,180\n"
)


@pytest.fixture
def workspace_client(tmp_path, monkeypatch):
    root = tmp_path / "workspaces"

    monkeypatch.setattr(
        workspace_dataset,
        "WORKSPACE_ROOT",
        root,
    )

    monkeypatch.setattr(
        workspace_analysis,
        "WORKSPACE_ROOT",
        root,
    )

    with TestClient(app) as client:
        yield client, root


def upload_dataset(client, content, filename="collision_test.csv"):
    response = client.post(
        "/workspace/datasets",
        content=content.encode("utf-8"),
        headers={
            "Content-Type": "text/csv",
            "X-Filename": filename,
        },
    )

    assert response.status_code == 201, response.text

    return response.json()["dataset_id"]


def analyse(client, dataset_id):
    return client.post(
        f"/workspace/datasets/{dataset_id}/collisions/analyze"
    )


def test_missing_results_before_analysis(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = client.get(
        f"/workspace/datasets/{dataset_id}/collisions"
    )

    assert response.status_code == 404


def test_high_risk_close_encounter(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = analyse(client, dataset_id)

    assert response.status_code == 200, response.text

    result = response.json()
    summary = result["summary"]

    assert summary["total_observations"] == 5
    assert summary["unique_vessels"] == 3
    assert summary["discovered_encounters"] == 1
    assert summary["evaluated_encounters"] == 1
    assert summary["high_risk"] == 1
    assert summary["medium_risk"] == 0
    assert summary["low_risk"] == 0
    assert summary["vessels_in_encounters"] == 2

    event = result["top_encounters"][0]

    assert event["vessel_id1"] == 111111111
    assert event["vessel_id2"] == 222222222
    assert event["risk_level"] == "High"
    assert event["risk_score"] == 90
    assert event["motion_status"] == "Stationary Relative Motion"
    assert event["current_distance_nm"] < 0.5


def test_repeated_observations_grouped(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = analyse(client, dataset_id)

    assert response.status_code == 200
    assert response.json()["summary"]["discovered_encounters"] == 1


def test_distant_vessels_not_detected(workspace_client):
    client, _ = workspace_client

    content = (
        "vessel_id,t,lat,lon,speed,course,heading\n"
        "111111111,2026-01-01T10:00:00Z,12,76,10,90,90\n"
        "222222222,2026-01-01T10:00:00Z,15,79,10,90,90\n"
    )

    dataset_id = upload_dataset(client, content)
    response = analyse(client, dataset_id)

    assert response.status_code == 200, response.text
    assert response.json()["summary"]["discovered_encounters"] == 0
    assert response.json()["top_encounters"] == []


def test_120_second_gap_rejected(workspace_client):
    client, _ = workspace_client

    content = (
        "vessel_id,t,lat,lon,speed,course,heading\n"
        "111111111,2026-01-01T10:00:00Z,12,76,0,90,90\n"
        "222222222,2026-01-01T10:02:00Z,12.0005,76,0,90,90\n"
    )

    dataset_id = upload_dataset(client, content)
    response = analyse(client, dataset_id)

    assert response.status_code == 200, response.text
    assert response.json()["summary"]["discovered_encounters"] == 0


def test_60_second_gap_accepted(workspace_client):
    client, _ = workspace_client

    content = (
        "vessel_id,t,lat,lon,speed,course,heading\n"
        "111111111,2026-01-01T10:00:00Z,12,76,0,90,90\n"
        "222222222,2026-01-01T10:01:00Z,12.0005,76,0,90,90\n"
    )

    dataset_id = upload_dataset(client, content)
    response = analyse(client, dataset_id)

    assert response.status_code == 200, response.text

    result = response.json()

    assert result["summary"]["discovered_encounters"] == 1
    assert result["top_encounters"][0]["time_gap_seconds"] == 60


def test_saved_results(workspace_client):
    client, root = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = analyse(client, dataset_id)

    assert response.status_code == 200

    directory = root / dataset_id

    json_path = directory / "collision_analysis.json"
    csv_path = directory / "collision_results.csv"

    assert json_path.is_file()
    assert csv_path.is_file()

    saved = client.get(
        f"/workspace/datasets/{dataset_id}/collisions"
    )

    assert saved.status_code == 200
    assert saved.json() == response.json()

    stored = json.loads(
        json_path.read_text(encoding="utf-8")
    )

    assert stored["summary"]["high_risk"] == 1

    dataframe = pd.read_csv(csv_path)

    assert len(dataframe) == 1
    assert dataframe.iloc[0]["risk_level"] == "High"


def test_metadata_updated(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    assert analyse(client, dataset_id).status_code == 200

    response = client.get(
        f"/workspace/datasets/{dataset_id}"
    )

    assert response.status_code == 200

    metadata = response.json()

    assert metadata["collision_analysis_status"] == "completed"
    assert metadata["collision_summary"]["high_risk"] == 1


def test_normalized_input_preserved(workspace_client):
    client, root = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    path = root / dataset_id / "normalized.csv"
    original = path.read_bytes()

    assert analyse(client, dataset_id).status_code == 200
    assert path.read_bytes() == original


def test_repeated_analysis_consistent(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    first = analyse(client, dataset_id)
    second = analyse(client, dataset_id)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["summary"] == second.json()["summary"]


def test_unknown_dataset_returns_404(workspace_client):
    client, _ = workspace_client

    response = analyse(
        client,
        "00000000-0000-4000-8000-000000000000",
    )

    assert response.status_code == 404


def test_datasets_are_isolated(workspace_client):
    client, root = workspace_client

    first_id = upload_dataset(
        client,
        CLOSE_CSV,
        "close.csv",
    )

    second_content = (
        "vessel_id,t,lat,lon,speed,course,heading\n"
        "444444444,2026-01-01T10:00:00Z,12,76,5,90,90\n"
        "555555555,2026-01-01T10:00:00Z,15,79,5,90,90\n"
    )

    second_id = upload_dataset(
        client,
        second_content,
        "distant.csv",
    )

    first = analyse(client, first_id)
    second = analyse(client, second_id)

    assert first.status_code == 200
    assert second.status_code == 200

    assert first.json()["summary"]["high_risk"] == 1
    assert second.json()["summary"]["discovered_encounters"] == 0

    assert (root / first_id / "collision_analysis.json").is_file()
    assert (root / second_id / "collision_analysis.json").is_file()


def test_risk_counts_match_encounters(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = analyse(client, dataset_id)
    assert response.status_code == 200

    summary = response.json()["summary"]

    assert (
        summary["high_risk"]
        + summary["medium_risk"]
        + summary["low_risk"]
        == summary["evaluated_encounters"]
    )


def test_screening_configuration(workspace_client):
    client, _ = workspace_client
    dataset_id = upload_dataset(client, CLOSE_CSV)

    response = analyse(client, dataset_id)
    assert response.status_code == 200

    config = response.json()["configuration"]

    assert config["encounter_radius_nm"] == 2.0
    assert config["time_tolerance_seconds"] == 60
    assert config["encounter_group_minutes"] == 5
    assert config["max_nearest_observations"] == 64
