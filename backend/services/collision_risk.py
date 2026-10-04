from math import cos, radians, sin, sqrt

import pandas as pd

from backend.config import DATA_DIR


PROCESSED_DATA_DIR = DATA_DIR / "processed"

VESSEL_DATA_PATH = (
    PROCESSED_DATA_DIR
    / "processed_vessel_positions.csv"
)

PROXIMITY_DATA_PATH = (
    PROCESSED_DATA_DIR
    / "processed_proximity_events.csv"
)


EARTH_RADIUS_METERS = 6371008.8
KNOT_TO_METERS_PER_SECOND = 0.514444
METERS_PER_NAUTICAL_MILE = 1852.0


def load_collision_datasets() -> tuple[
    pd.DataFrame,
    pd.DataFrame
]:
    if not VESSEL_DATA_PATH.exists():
        raise FileNotFoundError(
            "Processed vessel position data not found. "
            "Run dataset preprocessing first."
        )

    if not PROXIMITY_DATA_PATH.exists():
        raise FileNotFoundError(
            "Processed proximity event data not found. "
            "Run dataset preprocessing first."
        )

    vessel_data = pd.read_csv(
        VESSEL_DATA_PATH
    )

    proximity_data = pd.read_csv(
        PROXIMITY_DATA_PATH
    )

    vessel_data["t"] = pd.to_datetime(
        vessel_data["t"],
        errors="coerce",
        utc=True
    )

    proximity_data["t"] = pd.to_datetime(
        proximity_data["t"],
        errors="coerce",
        utc=True
    )

    return (
        vessel_data,
        proximity_data
    )


def calculate_distance_meters(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float
) -> float:
    mean_latitude = radians(
        (lat1 + lat2) / 2
    )

    delta_latitude = radians(
        lat2 - lat1
    )

    delta_longitude = radians(
        lon2 - lon1
    )

    x = (
        EARTH_RADIUS_METERS
        * delta_longitude
        * cos(mean_latitude)
    )

    y = (
        EARTH_RADIUS_METERS
        * delta_latitude
    )

    return sqrt(
        x ** 2
        + y ** 2
    )


def calculate_relative_position(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float
) -> tuple[float, float]:
    mean_latitude = radians(
        (lat1 + lat2) / 2
    )

    relative_x = (
        EARTH_RADIUS_METERS
        * radians(
            lon2 - lon1
        )
        * cos(mean_latitude)
    )

    relative_y = (
        EARTH_RADIUS_METERS
        * radians(
            lat2 - lat1
        )
    )

    return (
        relative_x,
        relative_y
    )


def calculate_velocity(
    speed_knots: float,
    course_degrees: float
) -> tuple[float, float]:
    speed_mps = (
        speed_knots
        * KNOT_TO_METERS_PER_SECOND
    )

    course_radians = radians(
        course_degrees
    )

    velocity_x = (
        speed_mps
        * sin(course_radians)
    )

    velocity_y = (
        speed_mps
        * cos(course_radians)
    )

    return (
        velocity_x,
        velocity_y
    )


def calculate_cpa(
    vessel1: dict,
    vessel2: dict
) -> dict:
    lat1 = float(
        vessel1["lat"]
    )

    lon1 = float(
        vessel1["lon"]
    )

    lat2 = float(
        vessel2["lat"]
    )

    lon2 = float(
        vessel2["lon"]
    )

    speed1 = float(
        vessel1["speed"]
    )

    speed2 = float(
        vessel2["speed"]
    )

    course1 = float(
        vessel1["course"]
    )

    course2 = float(
        vessel2["course"]
    )

    relative_x, relative_y = (
        calculate_relative_position(
            lat1,
            lon1,
            lat2,
            lon2
        )
    )

    velocity1_x, velocity1_y = (
        calculate_velocity(
            speed1,
            course1
        )
    )

    velocity2_x, velocity2_y = (
        calculate_velocity(
            speed2,
            course2
        )
    )

    relative_velocity_x = (
        velocity2_x
        - velocity1_x
    )

    relative_velocity_y = (
        velocity2_y
        - velocity1_y
    )

    velocity_squared = (
        relative_velocity_x ** 2
        + relative_velocity_y ** 2
    )

    current_distance_meters = (
        calculate_distance_meters(
            lat1,
            lon1,
            lat2,
            lon2
        )
    )

    if velocity_squared <= 0.000001:
        tcpa_seconds = 0.0
        dcpa_meters = (
            current_distance_meters
        )
    else:
        tcpa_seconds = -(
            (
                relative_x
                * relative_velocity_x
            )
            +
            (
                relative_y
                * relative_velocity_y
            )
        ) / velocity_squared

        closest_x = (
            relative_x
            + (
                relative_velocity_x
                * tcpa_seconds
            )
        )

        closest_y = (
            relative_y
            + (
                relative_velocity_y
                * tcpa_seconds
            )
        )

        dcpa_meters = sqrt(
            closest_x ** 2
            + closest_y ** 2
        )

    return {
        "current_distance_nm": round(
            current_distance_meters
            / METERS_PER_NAUTICAL_MILE,
            4
        ),
        "dcpa_nm": round(
            dcpa_meters
            / METERS_PER_NAUTICAL_MILE,
            4
        ),
        "tcpa_minutes": round(
            tcpa_seconds / 60,
            2
        )
    }


def classify_collision_risk(
    current_distance_nm: float,
    dcpa_nm: float,
    tcpa_minutes: float
) -> dict:
    if tcpa_minutes < 0:
        risk_level = "Low"
        risk_score = 10
        reason = (
            "Vessels are moving away from "
            "their closest approach."
        )

    elif (
        dcpa_nm <= 0.5
        and tcpa_minutes <= 15
    ):
        risk_level = "High"
        risk_score = 90
        reason = (
            "Very small closest approach "
            "with short time to collision risk."
        )

    elif (
        dcpa_nm <= 1.0
        and tcpa_minutes <= 30
    ):
        risk_level = "Medium"
        risk_score = 60
        reason = (
            "Vessels may approach within "
            "a potentially unsafe distance."
        )

    elif current_distance_nm <= 1.0:
        risk_level = "Medium"
        risk_score = 50
        reason = (
            "Vessels are currently operating "
            "within close proximity."
        )

    else:
        risk_level = "Low"
        risk_score = 20
        reason = (
            "Current vessel separation and "
            "closest approach indicate low risk."
        )

    return {
        "risk_level": risk_level,
        "risk_score": risk_score,
        "reason": reason
    }


def get_nearest_vessel_position(
    dataframe: pd.DataFrame,
    vessel_id: int,
    event_time: pd.Timestamp
) -> dict | None:
    vessel_data = dataframe[
        dataframe["vessel_id"]
        == vessel_id
    ].copy()

    if vessel_data.empty:
        return None

    vessel_data["time_difference"] = (
        vessel_data["t"]
        - event_time
    ).abs()

    vessel_data = vessel_data.sort_values(
        by="time_difference"
    )

    nearest = vessel_data.iloc[0]

    required_values = [
        nearest["lat"],
        nearest["lon"],
        nearest["speed"],
        nearest["course"]
    ]

    if any(
        pd.isna(value)
        for value in required_values
    ):
        return None

    return {
        "vessel_id": int(
            nearest["vessel_id"]
        ),
        "lat": float(
            nearest["lat"]
        ),
        "lon": float(
            nearest["lon"]
        ),
        "speed": float(
            nearest["speed"]
        ),
        "course": float(
            nearest["course"]
        ),
        "timestamp": (
            nearest["t"].isoformat()
        )
    }


def analyze_collision_event(
    vessel_id1: int,
    vessel_id2: int,
    event_time: pd.Timestamp
) -> dict | None:
    vessel_data, _ = (
        load_collision_datasets()
    )

    vessel1 = get_nearest_vessel_position(
        vessel_data,
        vessel_id1,
        event_time
    )

    vessel2 = get_nearest_vessel_position(
        vessel_data,
        vessel_id2,
        event_time
    )

    if (
        vessel1 is None
        or vessel2 is None
    ):
        return None

    cpa_result = calculate_cpa(
        vessel1,
        vessel2
    )

    risk = classify_collision_risk(
        current_distance_nm=(
            cpa_result[
                "current_distance_nm"
            ]
        ),
        dcpa_nm=(
            cpa_result["dcpa_nm"]
        ),
        tcpa_minutes=(
            cpa_result[
                "tcpa_minutes"
            ]
        )
    )

    return {
        "vessel_1": vessel1,
        "vessel_2": vessel2,
        "current_distance_nm": (
            cpa_result[
                "current_distance_nm"
            ]
        ),
        "dcpa_nm": (
            cpa_result["dcpa_nm"]
        ),
        "tcpa_minutes": (
            cpa_result[
                "tcpa_minutes"
            ]
        ),
        "risk_level": (
            risk["risk_level"]
        ),
        "risk_score": (
            risk["risk_score"]
        ),
        "reason": (
            risk["reason"]
        )
    }


def analyze_proximity_events() -> dict:
    vessel_data, proximity_data = (
        load_collision_datasets()
    )

    results = []

    for record in proximity_data.to_dict(
        orient="records"
    ):
        event_time = pd.Timestamp(
            record["t"]
        )

        vessel_id1 = int(
            record["vessel_id1"]
        )

        vessel_id2 = int(
            record["vessel_id2"]
        )

        vessel1 = get_nearest_vessel_position(
            vessel_data,
            vessel_id1,
            event_time
        )

        vessel2 = get_nearest_vessel_position(
            vessel_data,
            vessel_id2,
            event_time
        )

        if (
            vessel1 is None
            or vessel2 is None
        ):
            continue

        cpa_result = calculate_cpa(
            vessel1,
            vessel2
        )

        risk = classify_collision_risk(
            current_distance_nm=(
                cpa_result[
                    "current_distance_nm"
                ]
            ),
            dcpa_nm=(
                cpa_result["dcpa_nm"]
            ),
            tcpa_minutes=(
                cpa_result[
                    "tcpa_minutes"
                ]
            )
        )

        results.append(
            {
                "proximity_event_id": int(
                    record[
                        "proximity_event_id"
                    ]
                ),
                "vessel_id1": vessel_id1,
                "vessel_id2": vessel_id2,
                "event_time": (
                    event_time.isoformat()
                ),
                "current_distance_nm": (
                    cpa_result[
                        "current_distance_nm"
                    ]
                ),
                "dcpa_nm": (
                    cpa_result[
                        "dcpa_nm"
                    ]
                ),
                "tcpa_minutes": (
                    cpa_result[
                        "tcpa_minutes"
                    ]
                ),
                "risk_level": (
                    risk["risk_level"]
                ),
                "risk_score": (
                    risk["risk_score"]
                )
            }
        )

    if not results:
        return {
            "total_events": 0,
            "high_risk": 0,
            "medium_risk": 0,
            "low_risk": 0,
            "events": []
        }

    result_dataframe = pd.DataFrame(
        results
    )

    high_risk = int(
        (
            result_dataframe[
                "risk_level"
            ]
            == "High"
        ).sum()
    )

    medium_risk = int(
        (
            result_dataframe[
                "risk_level"
            ]
            == "Medium"
        ).sum()
    )

    low_risk = int(
        (
            result_dataframe[
                "risk_level"
            ]
            == "Low"
        ).sum()
    )

    result_dataframe = (
        result_dataframe
        .sort_values(
            by="risk_score",
            ascending=False
        )
        .reset_index(
            drop=True
        )
    )

    output_path = (
        PROCESSED_DATA_DIR
        / "collision_risk_results.csv"
    )

    result_dataframe.to_csv(
        output_path,
        index=False
    )

    return {
        "total_events": int(
            len(result_dataframe)
        ),
        "high_risk": high_risk,
        "medium_risk": medium_risk,
        "low_risk": low_risk,
        "events": (
            result_dataframe
            .head(20)
            .to_dict(
                orient="records"
            )
        )
    }