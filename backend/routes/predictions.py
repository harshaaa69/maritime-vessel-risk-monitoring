
import math

from fastapi import APIRouter, HTTPException, Query

from backend.services.monitoring_service import get_vessel_trajectory
from backend.services.trajectory_prediction import (
    predict_future_trajectory,
)


router = APIRouter(
    prefix="/predictions",
    tags=["Trajectory Prediction"],
)


@router.get("/vessels/{vessel_id}")
def predict_vessel_trajectory(
    vessel_id: int,
    horizon_minutes: int = Query(default=15, ge=1, le=60),
    step_minutes: int = Query(default=5, ge=1, le=60),
):
    if vessel_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Vessel ID must be a positive integer.",
        )

    if step_minutes > horizon_minutes:
        raise HTTPException(
            status_code=422,
            detail="Prediction interval cannot exceed the horizon.",
        )

    vessel_data = get_vessel_trajectory(
        vessel_id=vessel_id,
        limit=1000,
    )

    if vessel_data is None:
        raise HTTPException(
            status_code=404,
            detail=f"Vessel {vessel_id} was not found.",
        )

    trajectory = vessel_data.get("trajectory", [])

    if not trajectory:
        raise HTTPException(
            status_code=422,
            detail="No historical trajectory is available for this vessel.",
        )

    latest = trajectory[-1]

    required_fields = (
        "latitude",
        "longitude",
        "speed",
        "course",
        "timestamp",
    )

    if any(latest.get(field) is None for field in required_fields):
        raise HTTPException(
            status_code=422,
            detail="The latest AIS observation has incomplete movement data.",
        )

    try:
        for field in ("latitude", "longitude", "speed", "course"):
            if not math.isfinite(float(latest[field])):
                raise ValueError(f"Invalid {field} value.")

        result = predict_future_trajectory(
            vessel_id=vessel_id,
            latitude=latest["latitude"],
            longitude=latest["longitude"],
            speed_knots=latest["speed"],
            course_degrees=latest["course"],
            timestamp=latest["timestamp"],
            horizon_minutes=horizon_minutes,
            step_minutes=step_minutes,
        )
    except (ValueError, TypeError, OverflowError) as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    return {
        **result,
        "source": "historical_ais",
        "prediction_type": "baseline_forecast",
        "historical_positions_available": vessel_data["total_positions"],
        "reference_observation": {
            "latitude": latest["latitude"],
            "longitude": latest["longitude"],
            "speed": latest["speed"],
            "course": latest["course"],
            "heading": latest["heading"],
            "timestamp": latest["timestamp"],
        },
        "disclaimer": (
            "Forecast based on historical AIS speed and course. "
            "Not intended for real-time navigation or collision avoidance."
        ),
    }
