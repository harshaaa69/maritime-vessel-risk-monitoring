
import pandas as pd

from backend.services.trajectory_prediction import (
    predict_future_trajectory,
)
from backend.services.workspace_analysis import (
    WorkspaceAnalysisError,
    get_dataset_paths,
)


def load_workspace_positions(dataset_id):
    paths = get_dataset_paths(dataset_id)

    dataframe = pd.read_csv(
        paths["normalized_path"]
    )

    required_columns = [
        "vessel_id",
        "t",
        "lat",
        "lon",
        "speed",
        "course",
    ]

    missing = [
        column
        for column in required_columns
        if column not in dataframe.columns
    ]

    if missing:
        raise WorkspaceAnalysisError(
            "Missing required columns in the validated dataset: "
            + ", ".join(missing),
            422,
        )

    if "heading" not in dataframe.columns:
        dataframe["heading"] = float("nan")

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        utc=True,
        errors="coerce",
    )

    numeric_columns = [
        "vessel_id",
        "lat",
        "lon",
        "speed",
        "course",
        "heading",
    ]

    for column in numeric_columns:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    dataframe = dataframe.dropna(
        subset=required_columns
    ).copy()

    dataframe = dataframe[
        dataframe["vessel_id"].gt(0)
        & dataframe["vessel_id"].mod(1).eq(0)
        & dataframe["lat"].between(-90, 90)
        & dataframe["lon"].between(-180, 180)
        & dataframe["speed"].between(0, 100)
        & dataframe["course"].between(0, 360)
    ].copy()

    if dataframe.empty:
        raise WorkspaceAnalysisError(
            "No valid vessel observations are available "
            "for trajectory prediction.",
            422,
        )

    dataframe["vessel_id"] = dataframe[
        "vessel_id"
    ].astype(int)

    dataframe = (
        dataframe
        .sort_values(
            ["vessel_id", "t"],
            kind="stable",
        )
        .drop_duplicates(
            subset=["vessel_id", "t"],
            keep="last",
        )
        .reset_index(drop=True)
    )

    return dataframe


def serialize_position(record):
    heading = record["heading"]

    if pd.isna(heading):
        heading = None
    elif not 0 <= float(heading) <= 360:
        heading = None
    else:
        heading = float(heading)

    return {
        "latitude": float(record["lat"]),
        "longitude": float(record["lon"]),
        "speed": float(record["speed"]),
        "course": float(record["course"]),
        "heading": heading,
        "timestamp": record["t"].isoformat(),
    }


def get_workspace_vessels(dataset_id, limit=1000):
    dataframe = load_workspace_positions(
        dataset_id
    )

    latest = (
        dataframe
        .groupby("vessel_id", sort=True)
        .tail(1)
        .sort_values("vessel_id")
    )

    total_vessels = len(latest)

    vessels = []

    for _, record in latest.head(limit).iterrows():
        vessels.append({
            "vessel_id": int(record["vessel_id"]),
            **serialize_position(record),
        })

    return {
        "dataset_id": dataset_id,
        "total_vessels": total_vessels,
        "returned_vessels": len(vessels),
        "vessels": vessels,
        "data_source": "uploaded_historical_ais",
    }


def get_workspace_vessel_trajectory(
    dataset_id,
    vessel_id,
    limit=500,
):
    dataframe = load_workspace_positions(
        dataset_id
    )

    vessel_data = dataframe[
        dataframe["vessel_id"] == vessel_id
    ]

    if vessel_data.empty:
        raise WorkspaceAnalysisError(
            f"Vessel {vessel_id} was not found "
            "in this uploaded dataset.",
            404,
        )

    records = []

    for _, record in vessel_data.tail(limit).iterrows():
        records.append(
            serialize_position(record)
        )

    return {
        "dataset_id": dataset_id,
        "vessel_id": vessel_id,
        "total_positions": len(vessel_data),
        "returned_positions": len(records),
        "start_time": vessel_data.iloc[0]["t"].isoformat(),
        "end_time": vessel_data.iloc[-1]["t"].isoformat(),
        "trajectory": records,
        "data_source": "uploaded_historical_ais",
    }


def get_workspace_vessel_prediction(
    dataset_id,
    vessel_id,
    horizon_minutes=15,
    step_minutes=5,
):
    dataframe = load_workspace_positions(
        dataset_id
    )

    vessel_data = dataframe[
        dataframe["vessel_id"] == vessel_id
    ]

    if vessel_data.empty:
        raise WorkspaceAnalysisError(
            f"Vessel {vessel_id} was not found "
            "in this uploaded dataset.",
            404,
        )

    latest = serialize_position(
        vessel_data.iloc[-1]
    )

    try:
        prediction = predict_future_trajectory(
            vessel_id=int(vessel_id),
            latitude=latest["latitude"],
            longitude=latest["longitude"],
            speed_knots=latest["speed"],
            course_degrees=latest["course"],
            timestamp=latest["timestamp"],
            horizon_minutes=horizon_minutes,
            step_minutes=step_minutes,
        )
    except (ValueError, TypeError, OverflowError) as error:
        raise WorkspaceAnalysisError(
            str(error),
            422,
        ) from error

    return {
        **prediction,
        "dataset_id": dataset_id,
        "source": "uploaded_historical_ais",
        "prediction_type": "baseline_forecast",
        "historical_positions_available": len(vessel_data),
        "reference_observation": latest,
        "disclaimer": (
            "Forecast calculated from the latest available "
            "historical AIS observation in the selected uploaded "
            "dataset. Assumes constant speed and course. "
            "Not intended for live navigation or collision avoidance."
        ),
    }
