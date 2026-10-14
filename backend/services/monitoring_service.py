import pandas as pd

from backend.config import DATA_DIR
from backend.services.ais_preprocessor import (
    preprocess_vessel_positions
)


PROCESSED_DATA_DIR = DATA_DIR / "processed"

VESSEL_DATA_PATH = (
    PROCESSED_DATA_DIR
    / "processed_vessel_positions.csv"
)


def load_monitoring_data() -> pd.DataFrame:
    if not VESSEL_DATA_PATH.exists():
        dataframe = preprocess_vessel_positions()
    else:
        dataframe = pd.read_csv(
            VESSEL_DATA_PATH
        )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe = dataframe.dropna(
        subset=[
            "vessel_id",
            "lat",
            "lon",
            "t"
        ]
    )

    return dataframe


def get_monitoring_summary() -> dict:
    dataframe = load_monitoring_data()

    total_positions = int(
        len(dataframe)
    )

    unique_vessels = int(
        dataframe[
            "vessel_id"
        ].nunique()
    )

    start_time = dataframe[
        "t"
    ].min()

    end_time = dataframe[
        "t"
    ].max()

    average_speed = pd.to_numeric(
        dataframe["speed"],
        errors="coerce"
    ).mean()

    maximum_speed = pd.to_numeric(
        dataframe["speed"],
        errors="coerce"
    ).max()

    return {
        "total_positions": (
            total_positions
        ),
        "unique_vessels": (
            unique_vessels
        ),
        "average_speed": (
            round(
                float(average_speed),
                2
            )
            if pd.notna(
                average_speed
            )
            else None
        ),
        "maximum_speed": (
            round(
                float(maximum_speed),
                2
            )
            if pd.notna(
                maximum_speed
            )
            else None
        ),
        "start_time": (
            start_time.isoformat()
            if pd.notna(
                start_time
            )
            else None
        ),
        "end_time": (
            end_time.isoformat()
            if pd.notna(
                end_time
            )
            else None
        )
    }


def get_latest_vessel_positions(
    limit: int = 500
) -> list[dict]:
    dataframe = load_monitoring_data()

    latest_positions = (
        dataframe
        .sort_values(
            by=[
                "vessel_id",
                "t"
            ]
        )
        .groupby(
            "vessel_id",
            as_index=False
        )
        .tail(1)
        .sort_values(
            by="t",
            ascending=False
        )
        .head(limit)
        .copy()
    )

    latest_positions[
        "timestamp"
    ] = (
        latest_positions[
            "t"
        ]
        .dt.strftime(
            "%Y-%m-%dT%H:%M:%S%z"
        )
    )

    numeric_columns = [
        "lat",
        "lon",
        "speed",
        "course",
        "heading"
    ]

    for column in numeric_columns:
        latest_positions[
            column
        ] = pd.to_numeric(
            latest_positions[
                column
            ],
            errors="coerce"
        )

    result = latest_positions[
        [
            "vessel_id",
            "lat",
            "lon",
            "speed",
            "course",
            "heading",
            "timestamp"
        ]
    ].copy()

    result = result.rename(
        columns={
            "lat": "latitude",
            "lon": "longitude"
        }
    )

    result = (
        result
        .astype(object)
        .where(
            pd.notna(result),
            None
        )
    )

    return result.to_dict(
        orient="records"
    )


def get_vessel_trajectory(
    vessel_id: int,
    limit: int = 1000
) -> dict | None:
    dataframe = load_monitoring_data()

    vessel_data = dataframe[
        dataframe[
            "vessel_id"
        ]
        == vessel_id
    ].copy()

    if vessel_data.empty:
        return None

    vessel_data = (
        vessel_data
        .sort_values(
            by="t"
        )
        .tail(limit)
        .copy()
    )

    vessel_data[
        "timestamp"
    ] = (
        vessel_data[
            "t"
        ]
        .dt.strftime(
            "%Y-%m-%dT%H:%M:%S%z"
        )
    )

    numeric_columns = [
        "lat",
        "lon",
        "speed",
        "course",
        "heading"
    ]

    for column in numeric_columns:
        vessel_data[
            column
        ] = pd.to_numeric(
            vessel_data[
                column
            ],
            errors="coerce"
        )

    trajectory = vessel_data[
        [
            "lat",
            "lon",
            "speed",
            "course",
            "heading",
            "timestamp"
        ]
    ].copy()

    trajectory = trajectory.rename(
        columns={
            "lat": "latitude",
            "lon": "longitude"
        }
    )

    trajectory = (
        trajectory
        .astype(object)
        .where(
            pd.notna(
                trajectory
            ),
            None
        )
    )

    start_time = vessel_data[
        "t"
    ].min()

    end_time = vessel_data[
        "t"
    ].max()

    average_speed = pd.to_numeric(
        vessel_data[
            "speed"
        ],
        errors="coerce"
    ).mean()

    maximum_speed = pd.to_numeric(
        vessel_data[
            "speed"
        ],
        errors="coerce"
    ).max()

    return {
        "vessel_id": vessel_id,
        "total_positions": int(
            len(vessel_data)
        ),
        "average_speed": (
            round(
                float(
                    average_speed
                ),
                2
            )
            if pd.notna(
                average_speed
            )
            else None
        ),
        "maximum_speed": (
            round(
                float(
                    maximum_speed
                ),
                2
            )
            if pd.notna(
                maximum_speed
            )
            else None
        ),
        "start_time": (
            start_time.isoformat()
            if pd.notna(
                start_time
            )
            else None
        ),
        "end_time": (
            end_time.isoformat()
            if pd.notna(
                end_time
            )
            else None
        ),
        "trajectory": (
            trajectory.to_dict(
                orient="records"
            )
        )
    }