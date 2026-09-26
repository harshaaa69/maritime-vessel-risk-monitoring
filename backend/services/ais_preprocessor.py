import numpy as np
import pandas as pd

from backend.config import DATA_DIR


RAW_DATA_DIR = DATA_DIR / "raw"
PROCESSED_DATA_DIR = DATA_DIR / "processed"

PROCESSED_DATA_DIR.mkdir(
    parents=True,
    exist_ok=True
)


def load_ais_dataset(
    filename: str
) -> pd.DataFrame:
    file_path = RAW_DATA_DIR / filename

    if not file_path.exists():
        raise FileNotFoundError(
            f"AIS dataset not found: {file_path}"
        )

    return pd.read_csv(file_path)


def inspect_dataset(
    dataframe: pd.DataFrame
) -> dict:
    return {
        "rows": int(dataframe.shape[0]),
        "columns": int(dataframe.shape[1]),
        "column_names": dataframe.columns.tolist(),
        "missing_values": {
            column: int(value)
            for column, value in dataframe.isnull().sum().items()
        },
        "duplicate_rows": int(
            dataframe.duplicated().sum()
        )
    }


def standardize_column_names(
    dataframe: pd.DataFrame
) -> pd.DataFrame:
    dataframe = dataframe.copy()

    dataframe.columns = [
        column.strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
        for column in dataframe.columns
    ]

    return dataframe


def calculate_haversine_distance(
    latitude: pd.Series,
    longitude: pd.Series,
    previous_latitude: pd.Series,
    previous_longitude: pd.Series
) -> pd.Series:
    earth_radius_km = 6371.0088

    lat1 = np.radians(
        previous_latitude.astype(float)
    )

    lon1 = np.radians(
        previous_longitude.astype(float)
    )

    lat2 = np.radians(
        latitude.astype(float)
    )

    lon2 = np.radians(
        longitude.astype(float)
    )

    delta_lat = lat2 - lat1
    delta_lon = lon2 - lon1

    value = (
        np.sin(delta_lat / 2) ** 2
        + np.cos(lat1)
        * np.cos(lat2)
        * np.sin(delta_lon / 2) ** 2
    )

    distance = (
        2
        * earth_radius_km
        * np.arcsin(
            np.sqrt(value)
        )
    )

    return pd.Series(
        distance,
        index=latitude.index
    )


def preprocess_vessel_positions() -> pd.DataFrame:
    dataframe = load_ais_dataset(
        "vessel_positions.csv"
    )

    dataframe = standardize_column_names(
        dataframe
    )

    required_columns = {
        "vessel_id",
        "t",
        "lon",
        "lat",
        "heading",
        "course",
        "speed"
    }

    missing_columns = (
        required_columns
        - set(dataframe.columns)
    )

    if missing_columns:
        raise ValueError(
            "Missing required columns: "
            + ", ".join(
                sorted(missing_columns)
            )
        )

    dataframe = (
        dataframe
        .drop_duplicates()
        .copy()
    )

    numeric_columns = [
        "lat",
        "lon",
        "heading",
        "course",
        "speed"
    ]

    for column in numeric_columns:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce"
        )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe = dataframe.dropna(
        subset=[
            "vessel_id",
            "t",
            "lat",
            "lon"
        ]
    )

    dataframe = dataframe[
        dataframe["lat"].between(
            -90,
            90
        )
    ]

    dataframe = dataframe[
        dataframe["lon"].between(
            -180,
            180
        )
    ]

    dataframe = dataframe[
        dataframe["heading"].isna()
        | dataframe["heading"].between(
            0,
            360
        )
    ]

    dataframe = dataframe[
        dataframe["course"].isna()
        | dataframe["course"].between(
            0,
            360
        )
    ]

    dataframe = dataframe[
        dataframe["speed"].isna()
        | (
            dataframe["speed"] >= 0
        )
    ]

    dataframe = (
        dataframe
        .sort_values(
            by=[
                "vessel_id",
                "t"
            ]
        )
        .reset_index(
            drop=True
        )
    )

    dataframe["previous_lat"] = (
        dataframe
        .groupby("vessel_id")["lat"]
        .shift(1)
    )

    dataframe["previous_lon"] = (
        dataframe
        .groupby("vessel_id")["lon"]
        .shift(1)
    )

    dataframe["previous_time"] = (
        dataframe
        .groupby("vessel_id")["t"]
        .shift(1)
    )

    dataframe["time_difference_seconds"] = (
        dataframe["t"]
        - dataframe["previous_time"]
    ).dt.total_seconds()

    dataframe["distance_from_previous_km"] = (
        calculate_haversine_distance(
            latitude=dataframe["lat"],
            longitude=dataframe["lon"],
            previous_latitude=dataframe[
                "previous_lat"
            ],
            previous_longitude=dataframe[
                "previous_lon"
            ]
        )
    )

    dataframe[
        "distance_from_previous_km"
    ] = (
        dataframe[
            "distance_from_previous_km"
        ]
        .fillna(0.0)
        .round(6)
    )

    raw_course_change = (
        dataframe
        .groupby("vessel_id")["course"]
        .diff()
    )

    dataframe["course_change"] = (
        (
            raw_course_change
            + 180
        )
        % 360
        - 180
    ).abs()

    dataframe["speed_change"] = (
        dataframe
        .groupby("vessel_id")["speed"]
        .diff()
    )

    output_path = (
        PROCESSED_DATA_DIR
        / "processed_vessel_positions.csv"
    )

    dataframe.to_csv(
        output_path,
        index=False
    )

    return dataframe


def preprocess_proximity_events() -> pd.DataFrame:
    dataframe = load_ais_dataset(
        "simulated_vessel_proximity_events.csv"
    )

    dataframe = standardize_column_names(
        dataframe
    )

    required_columns = {
        "vessel_id1",
        "vessel_id2",
        "lon",
        "lat",
        "t",
        "proximity_event_id"
    }

    missing_columns = (
        required_columns
        - set(dataframe.columns)
    )

    if missing_columns:
        raise ValueError(
            "Missing required columns: "
            + ", ".join(
                sorted(missing_columns)
            )
        )

    dataframe = (
        dataframe
        .drop_duplicates()
        .copy()
    )

    dataframe["lat"] = pd.to_numeric(
        dataframe["lat"],
        errors="coerce"
    )

    dataframe["lon"] = pd.to_numeric(
        dataframe["lon"],
        errors="coerce"
    )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe = dataframe.dropna(
        subset=[
            "vessel_id1",
            "vessel_id2",
            "lat",
            "lon",
            "t",
            "proximity_event_id"
        ]
    )

    dataframe = dataframe[
        dataframe["lat"].between(
            -90,
            90
        )
    ]

    dataframe = dataframe[
        dataframe["lon"].between(
            -180,
            180
        )
    ]

    dataframe = (
        dataframe
        .sort_values(
            by="t"
        )
        .reset_index(
            drop=True
        )
    )

    output_path = (
        PROCESSED_DATA_DIR
        / "processed_proximity_events.csv"
    )

    dataframe.to_csv(
        output_path,
        index=False
    )

    return dataframe


def preprocess_all_datasets() -> dict:
    vessel_positions = (
        preprocess_vessel_positions()
    )

    proximity_events = (
        preprocess_proximity_events()
    )

    return {
        "vessel_positions": {
            "rows": int(
                len(vessel_positions)
            ),
            "unique_vessels": int(
                vessel_positions[
                    "vessel_id"
                ].nunique()
            ),
            "output_file": (
                "processed_vessel_positions.csv"
            )
        },
        "proximity_events": {
            "rows": int(
                len(proximity_events)
            ),
            "unique_events": int(
                proximity_events[
                    "proximity_event_id"
                ].nunique()
            ),
            "output_file": (
                "processed_proximity_events.csv"
            )
        }
    }


def get_trajectory_summary() -> dict:
    dataframe = preprocess_vessel_positions()

    trajectory_summary = (
        dataframe
        .groupby("vessel_id")
        .agg(
            points=(
                "vessel_id",
                "size"
            ),
            start_time=(
                "t",
                "min"
            ),
            end_time=(
                "t",
                "max"
            ),
            average_speed=(
                "speed",
                "mean"
            ),
            maximum_speed=(
                "speed",
                "max"
            ),
            total_distance_km=(
                "distance_from_previous_km",
                "sum"
            )
        )
        .reset_index()
    )

    trajectory_summary[
        "average_speed"
    ] = (
        trajectory_summary[
            "average_speed"
        ]
        .round(2)
    )

    trajectory_summary[
        "maximum_speed"
    ] = (
        trajectory_summary[
            "maximum_speed"
        ]
        .round(2)
    )

    trajectory_summary[
        "total_distance_km"
    ] = (
        trajectory_summary[
            "total_distance_km"
        ]
        .round(2)
    )

    trajectories = (
        trajectory_summary
        .assign(
            start_time=lambda data: (
                data["start_time"]
                .astype(str)
            ),
            end_time=lambda data: (
                data["end_time"]
                .astype(str)
            )
        )
        .to_dict(
            orient="records"
        )
    )

    return {
        "total_vessels": int(
            trajectory_summary.shape[0]
        ),
        "total_positions": int(
            dataframe.shape[0]
        ),
        "trajectories": trajectories
    }