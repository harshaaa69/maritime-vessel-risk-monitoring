
import json
import os
import uuid
from datetime import datetime, timezone

from backend.services.vessel_behavior import analyze_vessel_behavior
from backend.services.workspace_dataset import (
    WORKSPACE_ROOT,
    get_workspace_dataset,
)


class WorkspaceAnalysisError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.status_code = status_code


def get_dataset_paths(dataset_id):
    metadata = get_workspace_dataset(dataset_id)

    if metadata is None:
        raise WorkspaceAnalysisError(
            "Workspace dataset not found.",
            404,
        )

    if metadata.get("status") != "validated":
        raise WorkspaceAnalysisError(
            "The dataset has not passed validation.",
            409,
        )

    directory = WORKSPACE_ROOT / dataset_id
    normalized_path = directory / "normalized.csv"
    metadata_path = directory / "metadata.json"
    analysis_path = directory / "behavior_analysis.json"

    if not normalized_path.is_file():
        raise WorkspaceAnalysisError(
            "The validated dataset file is missing.",
            409,
        )

    return {
        "metadata": metadata,
        "normalized_path": normalized_path,
        "metadata_path": metadata_path,
        "analysis_path": analysis_path,
    }


def write_json_atomically(path, data):
    temporary_path = path.with_name(
        f".{path.name}.{uuid.uuid4().hex}.tmp"
    )

    try:
        with temporary_path.open(
            "w",
            encoding="utf-8",
        ) as file:
            json.dump(
                data,
                file,
                indent=2,
                allow_nan=False,
            )

        os.replace(
            temporary_path,
            path,
        )

    finally:
        if temporary_path.exists():
            temporary_path.unlink()


def run_workspace_behavior_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    analysis = analyze_vessel_behavior(
        paths["normalized_path"]
    )

    completed_at = datetime.now(
        timezone.utc
    ).isoformat()

    result = {
        "dataset_id": dataset_id,
        "filename": paths["metadata"]["filename"],
        "analysis_type": "vessel_behavior",
        "status": "completed",
        "completed_at": completed_at,
        "data_source": "uploaded_historical_ais",
        "summary": {
            "input_records": analysis["input_records"],
            "valid_records": analysis["valid_records"],
            "unique_vessels": analysis["unique_vessels"],
            "prolonged_stop_events": analysis[
                "prolonged_stop_events"
            ],
            "movement_deviation_events": analysis[
                "movement_deviation_events"
            ],
        },
        "thresholds": {
            "stopping_speed_knots": analysis[
                "stopping_threshold_knots"
            ],
            "minimum_stop_minutes": analysis[
                "minimum_stop_minutes"
            ],
            "maximum_observation_gap_minutes": analysis[
                "maximum_observation_gap_minutes"
            ],
        },
        "stop_events": analysis["stop_events"],
        "deviation_events": analysis["deviation_events"],
        "interpretation": {
            "stopping": (
                "A qualifying stopping event requires consecutive "
                "low-speed AIS observations meeting the configured "
                "duration and reporting-gap thresholds. "
                "No detected events does not prove a vessel never stopped."
            ),
            "movement_deviation": (
                "Movement deviations are measured against recent "
                "observed movement, not a verified planned route."
            ),
        },
    }

    write_json_atomically(
        paths["analysis_path"],
        result,
    )

    updated_metadata = dict(
        paths["metadata"]
    )

    updated_metadata["analysis_status"] = "completed"
    updated_metadata["analysis_completed_at"] = completed_at
    updated_metadata["analysis_type"] = "vessel_behavior"
    updated_metadata["analysis_summary"] = result["summary"]

    write_json_atomically(
        paths["metadata_path"],
        updated_metadata,
    )

    return result


def get_workspace_behavior_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    analysis_path = paths["analysis_path"]

    if not analysis_path.is_file():
        raise WorkspaceAnalysisError(
            "Behaviour analysis has not been run for this dataset.",
            404,
        )

    with analysis_path.open(
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)
