
from math import cos, isfinite, radians, sin, sqrt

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

COLLISION_RESULTS_PATH = (
    PROCESSED_DATA_DIR
    / "collision_risk_results.csv"
)

EARTH_RADIUS_METERS = 6371008.8
KNOT_TO_METERS_PER_SECOND = 0.514444
METERS_PER_NAUTICAL_MILE = 1852.0

MAX_TIME_GAP_MINUTES = 1.0
MIN_RELATIVE_SPEED_MPS = 0.001


def load_collision_datasets() -> tuple[
    pd.DataFrame,
    pd.DataFrame
]:
    if not VESSEL_DATA_PATH.exists():
        raise FileNotFoundError(
            "Processed vessel positions not found. "
            "Run dataset preprocessing first."
        )

    if not PROXIMITY_DATA_PATH.exists():
        raise FileNotFoundError(
            "Processed proximity events not found. "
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

    return vessel_data, proximity_data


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
        * radians(lon2 - lon1)
        * cos(mean_latitude)
    )

    relative_y = (
        EARTH_RADIUS_METERS
        * radians(lat2 - lat1)
    )

    return relative_x, relative_y


def calculate_distance_meters(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float
) -> float:
    x, y = calculate_relative_position(
        lat1,
        lon1,
        lat2,
        lon2
    )

    return sqrt(x ** 2 + y ** 2)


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

    return velocity_x, velocity_y


def calculate_cpa(
    vessel1: dict,
    vessel2: dict
) -> dict:
    values = {}

    for number, vessel in [
        (1, vessel1),
        (2, vessel2)
    ]:
        for field in [
            "lat",
            "lon",
            "speed",
            "course"
        ]:
            value = float(vessel[field])

            if not isfinite(value):
                raise ValueError(
                    "Invalid vessel navigation data"
                )

            values[f"{field}{number}"] = value

    lat1 = values["lat1"]
    lon1 = values["lon1"]
    lat2 = values["lat2"]
    lon2 = values["lon2"]

    speed1 = values["speed1"]
    speed2 = values["speed2"]
    course1 = values["course1"]
    course2 = values["course2"]

    if (
        not -90 <= lat1 <= 90
        or not -90 <= lat2 <= 90
        or not -180 <= lon1 <= 180
        or not -180 <= lon2 <= 180
        or speed1 < 0
        or speed2 < 0
        or not 0 <= course1 <= 360
        or not 0 <= course2 <= 360
    ):
        raise ValueError(
            "Vessel navigation values are outside valid ranges"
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
        velocity2_x - velocity1_x
    )

    relative_velocity_y = (
        velocity2_y - velocity1_y
    )

    relative_speed_squared = (
        relative_velocity_x ** 2
        + relative_velocity_y ** 2
    )

    relative_speed = sqrt(
        relative_speed_squared
    )

    current_distance = sqrt(
        relative_x ** 2
        + relative_y ** 2
    )

    motion_status = "Stationary Relative Motion"
    tcpa_seconds = 0.0
    dcpa_meters = current_distance

    if relative_speed > MIN_RELATIVE_SPEED_MPS:
        position_velocity_dot = (
            relative_x * relative_velocity_x
            + relative_y * relative_velocity_y
        )

        tcpa_seconds = (
            -position_velocity_dot
            / relative_speed_squared
        )

        if tcpa_seconds > 0:
            motion_status = "Approaching"

            closest_x = (
                relative_x
                + relative_velocity_x * tcpa_seconds
            )

            closest_y = (
                relative_y
                + relative_velocity_y * tcpa_seconds
            )

            dcpa_meters = sqrt(
                closest_x ** 2
                + closest_y ** 2
            )
        else:
            motion_status = "Separating"

    return {
        "current_distance_nm": round(
            current_distance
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
        ),
        "motion_status": motion_status,
        "relative_speed_mps": round(
            relative_speed,
            4
        )
    }


def classify_collision_risk(
    current_distance_nm: float,
    dcpa_nm: float,
    tcpa_minutes: float,
    motion_status: str | None = None
) -> dict:
    if motion_status == "Stationary Relative Motion":
        if current_distance_nm <= 0.5:
            risk_level = "High"
            risk_score = 90
            reason = (
                "Vessels have very close separation "
                "without significant relative movement."
            )
        elif current_distance_nm <= 1.0:
            risk_level = "Medium"
            risk_score = 60
            reason = (
                "Vessels remain close with little "
                "relative movement."
            )
        else:
            risk_level = "Low"
            risk_score = 20
            reason = (
                "No significant relative movement "
                "at the current separation."
            )

    elif tcpa_minutes < 0:
        if current_distance_nm <= 0.5:
            risk_level = "Medium"
            risk_score = 50
            reason = (
                "Vessels are separating but "
                "remain at close range."
            )
        else:
            risk_level = "Low"
            risk_score = 10
            reason = (
                "The closest approach has passed."
            )

    elif dcpa_nm <= 0.5 and tcpa_minutes <= 15:
        risk_level = "High"
        risk_score = 90
        reason = (
            "Small predicted closest approach "
            "within 15 minutes."
        )

    elif dcpa_nm <= 1.0 and tcpa_minutes <= 30:
        risk_level = "Medium"
        risk_score = 60
        reason = (
            "Potential close encounter "
            "within 30 minutes."
        )

    elif current_distance_nm <= 1.0:
        risk_level = "Medium"
        risk_score = 50
        reason = (
            "Vessels currently have "
            "close separation."
        )

    else:
        risk_level = "Low"
        risk_score = 20
        reason = (
            "No close encounter identified "
            "by the current risk thresholds."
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
    timestamp = pd.Timestamp(
        event_time
    )

    if pd.isna(timestamp):
        return None

    if timestamp.tzinfo is None:
        timestamp = timestamp.tz_localize(
            "UTC"
        )
    else:
        timestamp = timestamp.tz_convert(
            "UTC"
        )

    vessel_data = dataframe.loc[
        dataframe["vessel_id"] == vessel_id
    ].copy()

    if vessel_data.empty:
        return None

    vessel_data["t"] = pd.to_datetime(
        vessel_data["t"],
        errors="coerce",
        utc=True
    )

    vessel_data["time_gap_minutes"] = (
        (vessel_data["t"] - timestamp)
        .abs()
        .dt.total_seconds()
        / 60
    )

    vessel_data = vessel_data.loc[
        vessel_data["time_gap_minutes"]
        <= MAX_TIME_GAP_MINUTES
    ].sort_values(
        by=["time_gap_minutes", "t"]
    )

    if vessel_data.empty:
        return None

    nearest = vessel_data.iloc[0].to_dict()

    required_fields = [
        "lat",
        "lon",
        "speed",
        "course"
    ]

    values = {}

    for field in required_fields:
        value = pd.to_numeric(
            nearest[field],
            errors="coerce"
        )

        if pd.isna(value):
            return None

        values[field] = float(value)

        if not isfinite(values[field]):
            return None

    if (
        not -90 <= values["lat"] <= 90
        or not -180 <= values["lon"] <= 180
        or values["speed"] < 0
        or not 0 <= values["course"] <= 360
    ):
        return None

    observation_time = pd.Timestamp(
        nearest["t"]
    )

    return {
        "vessel_id": vessel_id,
        "lat": values["lat"],
        "lon": values["lon"],
        "speed": values["speed"],
        "course": values["course"],
        "timestamp": observation_time.isoformat(),
        "time_gap_minutes": round(
            float(nearest["time_gap_minutes"]),
            4
        )
    }


def assess_vessel_pair(
    vessel1: dict,
    vessel2: dict
) -> dict:
    cpa = calculate_cpa(
        vessel1,
        vessel2
    )

    risk = classify_collision_risk(
        current_distance_nm=(
            cpa["current_distance_nm"]
        ),
        dcpa_nm=cpa["dcpa_nm"],
        tcpa_minutes=cpa["tcpa_minutes"],
        motion_status=cpa["motion_status"]
    )

    return {
        "vessel_1": vessel1,
        "vessel_2": vessel2,
        **cpa,
        **risk
    }


def analyze_collision_event(
    vessel_id1: int,
    vessel_id2: int,
    event_time: pd.Timestamp
) -> dict | None:
    if vessel_id1 == vessel_id2:
        raise ValueError(
            "Two different vessel IDs are required"
        )

    vessel_data, _ = load_collision_datasets()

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

    if vessel1 is None or vessel2 is None:
        return None

    return assess_vessel_pair(
        vessel1,
        vessel2
    )


def analyze_proximity_events() -> dict:
    vessel_data, proximity_data = (
        load_collision_datasets()
    )

    results = []
    skipped_events = 0

    for record in proximity_data.to_dict(
        orient="records"
    ):
        vessel_id1 = int(
            record["vessel_id1"]
        )

        vessel_id2 = int(
            record["vessel_id2"]
        )

        event_time = pd.Timestamp(
            record["t"]
        )

        if vessel_id1 == vessel_id2:
            skipped_events += 1
            continue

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

        if vessel1 is None or vessel2 is None:
            skipped_events += 1
            continue

        assessment = assess_vessel_pair(
            vessel1,
            vessel2
        )

        results.append(
            {
                "proximity_event_id": int(
                    record["proximity_event_id"]
                ),
                "vessel_id1": vessel_id1,
                "vessel_id2": vessel_id2,
                "event_time": event_time.isoformat(),
                "current_distance_nm": (
                    assessment["current_distance_nm"]
                ),
                "dcpa_nm": assessment["dcpa_nm"],
                "tcpa_minutes": (
                    assessment["tcpa_minutes"]
                ),
                "motion_status": (
                    assessment["motion_status"]
                ),
                "relative_speed_mps": (
                    assessment["relative_speed_mps"]
                ),
                "risk_level": (
                    assessment["risk_level"]
                ),
                "risk_score": (
                    assessment["risk_score"]
                )
            }
        )

    result_dataframe = pd.DataFrame(
        results,
        columns=[
            "proximity_event_id",
            "vessel_id1",
            "vessel_id2",
            "event_time",
            "current_distance_nm",
            "dcpa_nm",
            "tcpa_minutes",
            "motion_status",
            "relative_speed_mps",
            "risk_level",
            "risk_score"
        ]
    )

    PROCESSED_DATA_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    result_dataframe.to_csv(
        COLLISION_RESULTS_PATH,
        index=False
    )

    high_risk = sum(
        item["risk_level"] == "High"
        for item in results
    )

    medium_risk = sum(
        item["risk_level"] == "Medium"
        for item in results
    )

    low_risk = sum(
        item["risk_level"] == "Low"
        for item in results
    )

    results.sort(
        key=lambda item: item["risk_score"],
        reverse=True
    )

    return {
        "total_events": len(results),
        "source_events": len(proximity_data),
        "skipped_events": skipped_events,
        "high_risk": high_risk,
        "medium_risk": medium_risk,
        "low_risk": low_risk,
        "events": results[:20]
    }
