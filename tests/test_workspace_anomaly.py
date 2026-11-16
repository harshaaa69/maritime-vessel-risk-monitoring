
import json

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import (
    workspace_analysis,
    workspace_anomaly,
    workspace_dataset,
)
from backend.services.anomaly_detector import ANOMALY_FEATURES


SAMPLE_CSV = (
    "vessel_id,t,lat,lon,speed,course,heading\n"
    "111111111,2026-01-01T10:00:00Z,12.00,76.00,10,90,91\n"
    "111111111,2026-01-01T10:05:00Z,12.01,76.02,11,95,96\n"
    "111111111,2026-01-01T10:10:00Z,12.02,76.04,20,160,165\n"
    "222222222,2026-01-01T11:00:00Z,13.00,77.00,7,180,180\n"
    "222222222,2026-01-01T11:05:00Z,13.01,77.01,8,185,188\n"
    "222222222,2026-01-01T11:10:00Z,13.02,77.02,9,190,192\n"
)


class TestAnomalyModel:
    def predict(self, features):
        predictions = np.ones(
            len(features),
            dtype=int,
        )

        predictions[2] = -1

        return predictions

    def decision_function(self, features):
        scores = np.full(
            len(features),
            0.15,
            dtype=float,
        )

        scores[2] = -0.25

        return scores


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

    monkeypatch.setattr(
        workspace_anomaly,
        "get_trained_anomaly_model",
        lambda: TestAnomalyModel(),
    )

    with TestClient(app) as client:
        response = client.post(
            "/workspace/datasets",
            content=SAMPLE_CSV.encode("utf-8"),
            headers={
                "Content-Type": "text/csv",
                "X-Filename": "anomaly_test.csv",
            },
        )

        assert response.status_code == 201, response.text

        yield {
            "client": client,
            "dataset_id": response.json()["dataset_id"],
            "workspace_root": workspace_root,
        }


def test_anomaly_results_not_available_before_analysis(
    workspace_client,
):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    response = client.get(
        f"/workspace/datasets/{dataset_id}/anomalies"
    )

    assert response.status_code == 404


def test_anomaly_analysis_success(workspace_client):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 200, response.text

    result = response.json()
    summary = result["summary"]

    assert result["dataset_id"] == dataset_id
    assert result["status"] == "completed"
    assert result["model"] == "Isolation Forest"

    assert result["features_used"] == ANOMALY_FEATURES

    assert summary["total_records"] == 6
    assert summary["normal_records"] == 5
    assert summary["anomaly_records"] == 1
    assert summary["vessels_with_anomalies"] == 1
    assert summary["anomaly_percentage"] == 16.67

    assert len(result["top_anomalies"]) == 1


def test_anomaly_score_and_record_details(workspace_client):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 200

    result = response.json()
    anomaly = result["top_anomalies"][0]

    assert anomaly["vessel_id"] == 111111111
    assert anomaly["latitude"] == 12.02
    assert anomaly["longitude"] == 76.04
    assert anomaly["speed"] == 20.0
    assert anomaly["anomaly_score"] == 0.25
    assert anomaly["course_change"] == 65.0
    assert anomaly["absolute_speed_change"] == 9.0


def test_anomaly_results_saved_to_workspace(
    workspace_client,
):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]
    workspace_root = workspace_client["workspace_root"]

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 200

    directory = workspace_root / dataset_id

    assert (
        directory / "anomaly_analysis.json"
    ).is_file()

    assert (
        directory / "anomaly_results.csv"
    ).is_file()

    saved = client.get(
        f"/workspace/datasets/{dataset_id}/anomalies"
    )

    assert saved.status_code == 200
    assert saved.json() == response.json()

    with (
        directory / "anomaly_analysis.json"
    ).open("r", encoding="utf-8") as file:
        saved_json = json.load(file)

    assert saved_json["summary"]["anomaly_records"] == 1


def test_anomaly_metadata_updated(workspace_client):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 200

    metadata = client.get(
        f"/workspace/datasets/{dataset_id}"
    )

    assert metadata.status_code == 200

    result = metadata.json()

    assert result["status"] == "validated"
    assert result["anomaly_analysis_status"] == "completed"
    assert result["anomaly_summary"]["anomaly_records"] == 1
    assert "anomaly_analysis_completed_at" in result


def test_anomaly_analysis_does_not_change_normalized_csv(
    workspace_client,
):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]
    workspace_root = workspace_client["workspace_root"]

    normalized_path = (
        workspace_root
        / dataset_id
        / "normalized.csv"
    )

    before = normalized_path.read_bytes()

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 200

    after = normalized_path.read_bytes()

    assert before == after


def test_anomaly_analysis_can_run_again(workspace_client):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    first = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    second = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert first.status_code == 200
    assert second.status_code == 200

    assert first.json()["summary"] == second.json()["summary"]


def test_anomaly_analysis_missing_dataset(workspace_client):
    client = workspace_client["client"]

    response = client.post(
        "/workspace/datasets/"
        "00000000-0000-4000-8000-000000000000"
        "/anomalies/analyze"
    )

    assert response.status_code == 404


def test_anomaly_results_missing_dataset(workspace_client):
    client = workspace_client["client"]

    response = client.get(
        "/workspace/datasets/"
        "00000000-0000-4000-8000-000000000000"
        "/anomalies"
    )

    assert response.status_code == 404


def test_anomaly_features_generated_correctly(
    workspace_client,
):
    dataset_id = workspace_client["dataset_id"]

    dataframe = (
        workspace_anomaly.prepare_workspace_anomaly_features(
            dataset_id
        )
    )

    assert len(dataframe) == 6

    assert all(
        feature in dataframe.columns
        for feature in ANOMALY_FEATURES
    )

    vessel = dataframe[
        dataframe["vessel_id"] == 111111111
    ].sort_values("t")

    assert vessel.iloc[1]["absolute_speed_change"] == 1.0
    assert vessel.iloc[2]["absolute_speed_change"] == 9.0

    assert vessel.iloc[1]["course_change"] == 5.0
    assert vessel.iloc[2]["course_change"] == 65.0

    assert vessel.iloc[1]["time_gap_minutes"] == 5.0
    assert vessel.iloc[2]["time_gap_minutes"] == 5.0

    assert vessel.iloc[1]["distance_from_previous_km"] > 0


def test_anomaly_model_missing(
    workspace_client,
    monkeypatch,
):
    client = workspace_client["client"]
    dataset_id = workspace_client["dataset_id"]

    monkeypatch.setattr(
        workspace_anomaly,
        "get_trained_anomaly_model",
        workspace_anomaly.get_trained_anomaly_model.__wrapped__
        if hasattr(
            workspace_anomaly.get_trained_anomaly_model,
            "__wrapped__",
        )
        else lambda: (
            _ for _ in ()
        ).throw(
            workspace_analysis.WorkspaceAnalysisError(
                "The trained model is missing.",
                409,
            )
        ),
    )

    response = client.post(
        f"/workspace/datasets/{dataset_id}/anomalies/analyze"
    )

    assert response.status_code == 409


def test_anomaly_bad_dataset_identifier(workspace_client):
    client = workspace_client["client"]

    response = client.post(
        "/workspace/datasets/not-a-uuid/anomalies/analyze"
    )

    assert response.status_code == 404
