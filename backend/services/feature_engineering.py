import numpy as np
import pandas as pd

from backend.config import DATA_DIR
from backend.services.ais_preprocessor import (
    preprocess_vessel_positions
)


PROCESSED_DATA_DIR = DATA_DIR / "processed"

FEATURE_DATA_PATH = (
    PROCESSED_DATA_DIR
    / "feature_engineered_vessel_positions.csv"
)


def load_processed_vessel_data() -> pd.DataFrame:
    processed_path = (
        PROCESSED_DATA_DIR
        / "processed_vessel_positions.csv"
    )

    if not processed_path.exists():
        return preprocess_vessel_positions()

    dataframe = pd.read_csv(
        processed_path
    )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe["previous_time"] = pd.to_datetime(
        dataframe["previous_time"],
        errors="coerce",
        utc=True
    )

    return dataframe


def calculate_heading_course_difference(
    dataframe: pd.DataFrame
) -> pd.Series:
    difference = (
        dataframe["heading"]
        - dataframe["course"]
    ).abs()

    values = np.minimum(
        difference,
        360 - difference
    )

    return pd.Series(
        values,
        index=dataframe.index
    )


def engineer_anomaly_features() -> pd.DataFrame:
    dataframe = (
        load_processed_vessel_data()
        .copy()
    )

    dataframe["absolute_speed_change"] = (
        dataframe["speed_change"]
        .abs()
    )

    dataframe["time_gap_minutes"] = (
        dataframe[
            "time_difference_seconds"
        ]
        / 60
    )

    valid_time = (
        dataframe[
            "time_difference_seconds"
        ]
        > 0
    )

    dataframe["movement_rate_kmh"] = 0.0

    dataframe.loc[
        valid_time,
        "movement_rate_kmh"
    ] = (
        dataframe.loc[
            valid_time,
            "distance_from_previous_km"
        ]
        /
        (
            dataframe.loc[
                valid_time,
                "time_difference_seconds"
            ]
            / 3600
        )
    )

    dataframe[
        "heading_course_difference"
    ] = calculate_heading_course_difference(
        dataframe
    )

    dataframe[
        "distance_per_minute_km"
    ] = 0.0

    positive_minutes = (
        dataframe[
            "time_gap_minutes"
        ]
        > 0
    )

    dataframe.loc[
        positive_minutes,
        "distance_per_minute_km"
    ] = (
        dataframe.loc[
            positive_minutes,
            "distance_from_previous_km"
        ]
        /
        dataframe.loc[
            positive_minutes,
            "time_gap_minutes"
        ]
    )

    dataframe[
        "trajectory_point_number"
    ] = (
        dataframe
        .groupby("vessel_id")
        .cumcount()
        + 1
    )

    dataframe[
        "vessel_position_count"
    ] = (
        dataframe
        .groupby("vessel_id")[
            "vessel_id"
        ]
        .transform("size")
    )

    numeric_columns = [
        "speed",
        "heading",
        "course",
        "distance_from_previous_km",
        "time_difference_seconds",
        "course_change",
        "speed_change",
        "absolute_speed_change",
        "time_gap_minutes",
        "movement_rate_kmh",
        "heading_course_difference",
        "distance_per_minute_km"
    ]

    for column in numeric_columns:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce"
        )

    dataframe.to_csv(
        FEATURE_DATA_PATH,
        index=False
    )

    return dataframe


def get_eda_summary() -> dict:
    dataframe = engineer_anomaly_features()

    feature_columns = [
        "speed",
        "absolute_speed_change",
        "course_change",
        "distance_from_previous_km",
        "time_gap_minutes",
        "movement_rate_kmh",
        "heading_course_difference"
    ]

    feature_statistics = {}

    for column in feature_columns:
        series = (
            dataframe[column]
            .dropna()
        )

        feature_statistics[column] = {
            "count": int(
                series.count()
            ),
            "mean": round(
                float(
                    series.mean()
                ),
                4
            ),
            "median": round(
                float(
                    series.median()
                ),
                4
            ),
            "minimum": round(
                float(
                    series.min()
                ),
                4
            ),
            "maximum": round(
                float(
                    series.max()
                ),
                4
            ),
            "q25": round(
                float(
                    series.quantile(
                        0.25
                    )
                ),
                4
            ),
            "q75": round(
                float(
                    series.quantile(
                        0.75
                    )
                ),
                4
            )
        }

    start_time = dataframe[
        "t"
    ].min()

    end_time = dataframe[
        "t"
    ].max()

    return {
        "total_positions": int(
            len(dataframe)
        ),
        "unique_vessels": int(
            dataframe[
                "vessel_id"
            ].nunique()
        ),
        "start_time": (
            start_time.isoformat()
            if pd.notna(start_time)
            else None
        ),
        "end_time": (
            end_time.isoformat()
            if pd.notna(end_time)
            else None
        ),
        "feature_statistics": (
            feature_statistics
        )
    }


def get_vessel_feature_summary(
    vessel_id: int
) -> dict | None:
    dataframe = engineer_anomaly_features()

    vessel_data = dataframe[
        dataframe["vessel_id"]
        == vessel_id
    ].copy()

    if vessel_data.empty:
        return None

    start_time = vessel_data[
        "t"
    ].min()

    end_time = vessel_data[
        "t"
    ].max()

    return {
        "vessel_id": vessel_id,
        "positions": int(
            len(vessel_data)
        ),
        "average_speed": round(
            float(
                vessel_data[
                    "speed"
                ].mean()
            ),
            4
        ),
        "maximum_speed": round(
            float(
                vessel_data[
                    "speed"
                ].max()
            ),
            4
        ),
        "average_course_change": round(
            float(
                vessel_data[
                    "course_change"
                ].mean()
            ),
            4
        ),
        "maximum_course_change": round(
            float(
                vessel_data[
                    "course_change"
                ].max()
            ),
            4
        ),
        "total_distance_km": round(
            float(
                vessel_data[
                    "distance_from_previous_km"
                ].sum()
            ),
            4
        ),
        "average_time_gap_minutes": round(
            float(
                vessel_data[
                    "time_gap_minutes"
                ].mean()
            ),
            4
        ),
        "start_time": (
            start_time.isoformat()
            if pd.notna(start_time)
            else None
        ),
        "end_time": (
            end_time.isoformat()
            if pd.notna(end_time)
            else None
        )
    }