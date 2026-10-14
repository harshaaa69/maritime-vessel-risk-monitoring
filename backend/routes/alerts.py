
from typing import Literal

from fastapi import (
    APIRouter,
    HTTPException,
    Query
)

from backend.services.alert_service import (
    get_alert_list,
    get_alert_summary,
    get_vessel_alerts
)


router = APIRouter(
    prefix="/alerts",
    tags=["Maritime Alerts"]
)


@router.get("/summary")
def alert_summary():
    try:
        return get_alert_summary()

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


@router.get("/")
def list_alerts(
    limit: int = Query(
        default=50,
        ge=1,
        le=500
    ),
    alert_type: (
        Literal["anomaly", "collision"] | None
    ) = None,
    severity: (
        Literal["High", "Medium", "Review"] | None
    ) = None
):
    try:
        return get_alert_list(
            limit=limit,
            alert_type=alert_type,
            severity=severity
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


@router.get("/vessel/{vessel_id}")
def vessel_alerts(
    vessel_id: int
):
    try:
        return get_vessel_alerts(
            vessel_id
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
