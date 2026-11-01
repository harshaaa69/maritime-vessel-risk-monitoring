
import math
from datetime import datetime, timedelta, timezone


EARTH_RADIUS_KM = 6371.0088
KNOT_TO_KMH = 1.852


def validate_number(value, name):
    if isinstance(value, bool):
        raise ValueError(f"{name} must be a valid number.")

    try:
        result = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{name} must be a valid number.") from None

    if not math.isfinite(result):
        raise ValueError(f"{name} must be finite.")

    return result


def parse_timestamp(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("A valid AIS timestamp is required.")

    try:
        timestamp = datetime.fromisoformat(
            value.strip().replace("Z", "+00:00")
        )
    except ValueError:
        raise ValueError("Invalid AIS timestamp.") from None

    if timestamp.tzinfo is None:
        raise ValueError("AIS timestamp must include a timezone.")

    return timestamp.astimezone(timezone.utc)


def predict_position(
    latitude,
    longitude,
    speed_knots,
    course_degrees,
    horizon_minutes,
):
    latitude = validate_number(latitude, "Latitude")
    longitude = validate_number(longitude, "Longitude")
    speed_knots = validate_number(speed_knots, "Speed")
    course_degrees = validate_number(course_degrees, "Course")
    horizon_minutes = validate_number(
        horizon_minutes,
        "Prediction horizon",
    )

    if not -90 <= latitude <= 90:
        raise ValueError("Latitude must be between -90 and 90.")

    if not -180 <= longitude <= 180:
        raise ValueError("Longitude must be between -180 and 180.")

    if speed_knots < 0:
        raise ValueError("Speed cannot be negative.")

    if not 0 <= course_degrees <= 360:
        raise ValueError("Course must be between 0 and 360 degrees.")

    if not 0 <= horizon_minutes <= 60:
        raise ValueError(
            "Prediction horizon must be between 0 and 60 minutes."
        )

    distance_km = (
        speed_knots
        * KNOT_TO_KMH
        * horizon_minutes
        / 60.0
    )

    if distance_km == 0:
        return {
            "latitude": round(latitude, 8),
            "longitude": round(longitude, 8),
        }

    angular_distance = distance_km / EARTH_RADIUS_KM

    latitude_rad = math.radians(latitude)
    longitude_rad = math.radians(longitude)
    bearing_rad = math.radians(course_degrees % 360)

    next_latitude_rad = math.asin(
        math.sin(latitude_rad) * math.cos(angular_distance)
        + math.cos(latitude_rad)
        * math.sin(angular_distance)
        * math.cos(bearing_rad)
    )

    next_longitude_rad = longitude_rad + math.atan2(
        math.sin(bearing_rad)
        * math.sin(angular_distance)
        * math.cos(latitude_rad),
        math.cos(angular_distance)
        - math.sin(latitude_rad)
        * math.sin(next_latitude_rad),
    )

    next_latitude = math.degrees(next_latitude_rad)
    next_longitude = (
        (math.degrees(next_longitude_rad) + 180) % 360
    ) - 180

    return {
        "latitude": round(next_latitude, 8),
        "longitude": round(next_longitude, 8),
    }


def predict_future_trajectory(
    vessel_id,
    latitude,
    longitude,
    speed_knots,
    course_degrees,
    timestamp,
    horizon_minutes=15,
    step_minutes=5,
):
    if (
        isinstance(vessel_id, bool)
        or not isinstance(vessel_id, int)
        or vessel_id <= 0
    ):
        raise ValueError("Vessel ID must be a positive integer.")

    horizon_minutes = validate_number(
        horizon_minutes,
        "Prediction horizon",
    )
    step_minutes = validate_number(
        step_minutes,
        "Prediction interval",
    )

    if not 1 <= horizon_minutes <= 60:
        raise ValueError(
            "Prediction horizon must be between 1 and 60 minutes."
        )

    if not 1 <= step_minutes <= horizon_minutes:
        raise ValueError(
            "Prediction interval must be between 1 minute "
            "and the prediction horizon."
        )

    recorded_time = parse_timestamp(timestamp)

    current_position = predict_position(
        latitude=latitude,
        longitude=longitude,
        speed_knots=speed_knots,
        course_degrees=course_degrees,
        horizon_minutes=0,
    )

    speed_knots = validate_number(speed_knots, "Speed")
    course_degrees = validate_number(course_degrees, "Course")

    intervals = []
    elapsed = step_minutes

    while elapsed < horizon_minutes:
        intervals.append(elapsed)
        elapsed += step_minutes

    intervals.append(horizon_minutes)

    predictions = []

    for minutes in intervals:
        position = predict_position(
            latitude=latitude,
            longitude=longitude,
            speed_knots=speed_knots,
            course_degrees=course_degrees,
            horizon_minutes=minutes,
        )

        future_time = recorded_time + timedelta(
            minutes=minutes
        )

        predictions.append({
            "minutes_ahead": round(minutes, 4),
            "timestamp": future_time.isoformat(),
            "latitude": position["latitude"],
            "longitude": position["longitude"],
        })

    return {
        "vessel_id": vessel_id,
        "method": "constant_velocity_geodesic",
        "reference_timestamp": recorded_time.isoformat(),
        "reference_position": current_position,
        "speed_knots": speed_knots,
        "course_degrees": course_degrees,
        "horizon_minutes": horizon_minutes,
        "step_minutes": step_minutes,
        "predictions": predictions,
    }
