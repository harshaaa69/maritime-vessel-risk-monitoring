from datetime import datetime

from fastapi import (
    APIRouter,
    HTTPException,
    Query
)

import pandas as pd

from backend.services.collision_risk import (
    analyze_collision_event,
    analyze_proximity_events
)


router = APIRouter(
    prefix="/collisions",
    tags=["Collision Risk"]
)


@router.get("/summary")
def collision_summary():
    try:
        return analyze_proximity_events()

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/analyze")
def analyze_vessel_pair(
    vessel_id1: int = Query(...),
    vessel_id2: int = Query(...),
    event_time: datetime = Query(...)
):
    try:
        timestamp = pd.Timestamp(
            event_time
        )

        if timestamp.tzinfo is None:
            timestamp = timestamp.tz_localize(
                "UTC"
            )
        else:
            timestamp = timestamp.tz_convert(
                "UTC"
            )

        result = analyze_collision_event(
            vessel_id1=vessel_id1,
            vessel_id2=vessel_id2,
            event_time=timestamp
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Unable to find valid AIS "
                    "positions for the vessel pair"
                )
            )

        return result

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )