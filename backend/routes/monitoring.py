from fastapi import (
    APIRouter,
    HTTPException,
    Query
)

from backend.services.monitoring_service import (
    get_latest_vessel_positions,
    get_monitoring_summary,
    get_vessel_trajectory
)


router = APIRouter(
    prefix="/monitoring",
    tags=["Monitoring"]
)


@router.get("/summary")
def monitoring_summary():
    try:
        return get_monitoring_summary()

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/vessels")
def latest_vessels(
    limit: int = Query(
        default=500,
        ge=1,
        le=1000
    )
):
    try:
        return {
            "vessels": (
                get_latest_vessel_positions(
                    limit=limit
                )
            )
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get(
    "/vessels/{vessel_id}/trajectory"
)
def vessel_trajectory(
    vessel_id: int,
    limit: int = Query(
        default=1000,
        ge=1,
        le=5000
    )
):
    try:
        result = (
            get_vessel_trajectory(
                vessel_id=vessel_id,
                limit=limit
            )
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Vessel not found"
            )

        return result

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )