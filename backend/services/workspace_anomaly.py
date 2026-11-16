
import os
import uuid
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd

from backend.services.ais_preprocessor import (
    calculate_haversine_distance,
)
from backend.services.anomaly_detector import (
    ANOMALY_FEATURES,
    MODEL_PATH,
)
from backend.services.workspace_analysis import (
    WorkspaceAnalysisError,
    get_dataset_paths,
    write_json_atomically,
)


def prepare_workspace_anomaly_features(dataset_id):
    paths = get_dataset_paths(dataset_id)

    dataframe = pd.read_csv(
        paths["normalized_path"]
    )

    required = [
        "vessel_id",
        "t",
        "lat",
        "lon",
        "speed",
        "course",
        "heading",
    ]

    missing = [
        column
        for column in required
        if column not in dataframe.columns
    ]

    if missing:
        raise WorkspaceAnalysisError(
            "The validated dataset is missing columns: "
            + ", ".join(missing),
            422,
        )

    dataframe = dataframe.drop_duplicates().copy()

    for column in (
        "vessel_id",
        "lat",
        "lon",
        "speed",
        "course",
        "heading",
    ):
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        utc=True,
        errors="coerce",
    )

    dataframe = dataframe.dropna(
        subset=[
            "vessel_id",
            "t",
            "lat",
            "lon",
        ]
    ).copy()

    dataframe = dataframe[
        dataframe["vessel_id"].gt(0)
        & dataframe["vessel_id"].mod(1).eq(0)
        & dataframe["lat"].between(-90, 90)
        & dataframe["lon"].between(-180, 180)
        & dataframe["heading"].isna()
        .combine(
            dataframe["heading"].between(0, 360),
            lambda first, second: first or second,
        )
        & dataframe["course"].between(0, 360)
        & dataframe["speed"].ge(0)
    ].copy()

    if dataframe.empty:
        raise WorkspaceAnalysisError(
            "No valid AIS observations are available "
            "for anomaly detection.",
            422,
        )

    dataframe["vessel_id"] = dataframe[
        "vessel_id"
    ].astype("int64")

    dataframe = (
        dataframe.sort_values(
            ["vessel_id", "t"]
        )
        .reset_index(drop=True)
    )

    grouped = dataframe.groupby(
        "vessel_id"
    )

    dataframe["previous_lat"] = grouped[
        "lat"
    ].shift(1)

    dataframe["previous_lon"] = grouped[
        "lon"
    ].shift(1)

    dataframe["previous_time"] = grouped[
        "t"
    ].shift(1)

    dataframe["time_difference_seconds"] = (
        dataframe["t"]
        - dataframe["previous_time"]
    ).dt.total_seconds()

    dataframe["distance_from_previous_km"] = (
        calculate_haversine_distance(
            latitude=dataframe["lat"],
            longitude=dataframe["lon"],
            previous_latitude=dataframe["previous_lat"],
            previous_longitude=dataframe["previous_lon"],
        )
        .fillna(0.0)
        .round(6)
    )

    raw_course_change = dataframe.groupby(
        "vessel_id"
    )["course"].diff()

    dataframe["course_change"] = (
        (raw_course_change + 180) % 360 - 180
    ).abs()

    dataframe["speed_change"] = dataframe.groupby(
        "vessel_id"
    )["speed"].diff()

    dataframe["absolute_speed_change"] = (
        dataframe["speed_change"].abs()
    )

    dataframe["time_gap_minutes"] = (
        dataframe["time_difference_seconds"] / 60
    )

    dataframe["movement_rate_kmh"] = 0.0

    valid_time = (
        dataframe["time_difference_seconds"] > 0
    )

    dataframe.loc[
        valid_time,
        "movement_rate_kmh",
    ] = (
        dataframe.loc[
            valid_time,
            "distance_from_previous_km",
        ]
        / (
            dataframe.loc[
                valid_time,
                "time_difference_seconds",
            ]
            / 3600
        )
    )

    heading_difference = (
        dataframe["heading"] - dataframe["course"]
    ).abs()

    dataframe["heading_course_difference"] = (
        np.minimum(
            heading_difference,
            360 - heading_difference,
        )
    )

    dataframe["distance_per_minute_km"] = 0.0

    positive_minutes = (
        dataframe["time_gap_minutes"] > 0
    )

    dataframe.loc[
        positive_minutes,
        "distance_per_minute_km",
    ] = (
        dataframe.loc[
            positive_minutes,
            "distance_from_previous_km",
        ]
        / dataframe.loc[
            positive_minutes,
            "time_gap_minutes",
        ]
    )

    dataframe["trajectory_point_number"] = (
        dataframe.groupby(
            "vessel_id"
        ).cumcount() + 1
    )

    dataframe["vessel_position_count"] = (
        dataframe.groupby(
            "vessel_id"
        )["vessel_id"].transform("size")
    )

    for column in ANOMALY_FEATURES:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    dataframe[ANOMALY_FEATURES] = (
        dataframe[ANOMALY_FEATURES]
        .replace(
            [np.inf, -np.inf],
            np.nan,
        )
    )

    return dataframe


def get_trained_anomaly_model():
    if not MODEL_PATH.is_file():
        raise WorkspaceAnalysisError(
            "The trained Isolation Forest model is missing. "
            "Restore the existing model before running "
            "workspace anomaly detection.",
            409,
        )

    try:
        pipeline = joblib.load(
            MODEL_PATH
        )
    except Exception as error:
        raise WorkspaceAnalysisError(
            "The trained anomaly model could not be loaded.",
            503,
        ) from error

    if not hasattr(pipeline, "predict"):
        raise WorkspaceAnalysisError(
            "The saved anomaly model is not a valid "
            "prediction pipeline.",
            503,
        )

    if not hasattr(pipeline, "decision_function"):
        raise WorkspaceAnalysisError(
            "The saved anomaly model does not support "
            "anomaly scoring.",
            503,
        )

    fitted_features = getattr(
        pipeline,
        "feature_names_in_",
        None,
    )

    if fitted_features is not None:
        if list(fitted_features) != ANOMALY_FEATURES:
            raise WorkspaceAnalysisError(
                "The trained model's feature schema "
                "does not match the workspace feature schema.",
                409,
            )

    return pipeline


def serialize_anomaly_record(record):
    timestamp = record["t"]

    def optional_number(value):
        if pd.isna(value):
            return None

        return round(float(value), 6)

    return {
        "vessel_id": int(record["vessel_id"]),
        "timestamp": timestamp.isoformat(),
        "latitude": float(record["lat"]),
        "longitude": float(record["lon"]),
        "speed": optional_number(record["speed"]),
        "course_change": optional_number(
            record["course_change"]
        ),
        "absolute_speed_change": optional_number(
            record["absolute_speed_change"]
        ),
        "distance_from_previous_km": optional_number(
            record["distance_from_previous_km"]
        ),
        "anomaly_score": round(
            float(record["anomaly_score"]),
            6,
        ),
    }


def run_workspace_anomaly_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    dataframe = prepare_workspace_anomaly_features(
        dataset_id
    )

    feature_data = dataframe[
        ANOMALY_FEATURES
    ].copy()

    missing_features = [
        column
        for column in ANOMALY_FEATURES
        if feature_data[column].isna().all()
    ]

    if missing_features:
        raise WorkspaceAnalysisError(
            "The uploaded dataset does not contain enough "
            "information to calculate these model features: "
            + ", ".join(missing_features),
            422,
        )

    pipeline = get_trained_anomaly_model()

    try:
        predictions = pipeline.predict(
            feature_data
        )

        decision_scores = pipeline.decision_function(
            feature_data
        )
    except (ValueError, TypeError) as error:
        raise WorkspaceAnalysisError(
            "The uploaded data is incompatible with "
            "the trained anomaly model: "
            + str(error),
            422,
        ) from error

    dataframe["anomaly_label"] = predictions

    dataframe["is_anomaly"] = (
        dataframe["anomaly_label"] == -1
    )

    dataframe["anomaly_score"] = (
        -decision_scores
    )

    dataframe = (
        dataframe.sort_values(
            "anomaly_score",
            ascending=False,
        )
        .reset_index(drop=True)
    )

    total_records = int(
        len(dataframe)
    )

    anomalous = dataframe[
        dataframe["is_anomaly"]
    ]

    anomaly_records = int(
        len(anomalous)
    )

    completed_at = datetime.now(
        timezone.utc
    ).isoformat()

    summary = {
        "total_records": total_records,
        "normal_records": total_records - anomaly_records,
        "anomaly_records": anomaly_records,
        "vessels_with_anomalies": int(
            anomalous["vessel_id"].nunique()
        ),
        "anomaly_percentage": round(
            anomaly_records / total_records * 100,
            2,
        ),
    }

    result = {
        "dataset_id": dataset_id,
        "filename": paths["metadata"]["filename"],
        "analysis_type": "isolation_forest_anomaly_detection",
        "status": "completed",
        "completed_at": completed_at,
        "data_source": "uploaded_historical_ais",
        "model": "Isolation Forest",
        "model_file": MODEL_PATH.name,
        "features_used": list(ANOMALY_FEATURES),
        "summary": summary,
        "top_anomalies": [
            serialize_anomaly_record(record)
            for _, record in anomalous.head(50).iterrows()
        ],
        "interpretation": (
            "Anomaly scores come from the existing trained "
            "Isolation Forest model. Higher scores indicate "
            "more unusual observations relative to the "
            "training data. Anomalies are not automatically "
            "evidence of unsafe navigation or misconduct."
        ),
    }

    directory = paths["normalized_path"].parent

    results_path = directory / "anomaly_results.csv"

    temporary_path = directory / (
        f".anomaly_results.{uuid.uuid4().hex}.tmp"
    )

    try:
        dataframe.to_csv(
            temporary_path,
            index=False,
        )

        os.replace(
            temporary_path,
            results_path,
        )
    finally:
        if temporary_path.exists():
            temporary_path.unlink()

    write_json_atomically(
        directory / "anomaly_analysis.json",
        result,
    )

    updated_metadata = dict(
        paths["metadata"]
    )

    updated_metadata["anomaly_analysis_status"] = "completed"
    updated_metadata["anomaly_analysis_completed_at"] = (
        completed_at
    )
    updated_metadata["anomaly_summary"] = summary

    write_json_atomically(
        paths["metadata_path"],
        updated_metadata,
    )

    return result


def get_workspace_anomaly_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    result_path = (
        paths["normalized_path"].parent
        / "anomaly_analysis.json"
    )

    if not result_path.is_file():
        raise WorkspaceAnalysisError(
            "Anomaly analysis has not been run "
            "for this dataset.",
            404,
        )

    import json

    with result_path.open(
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)
