from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend import models, schemas
from backend.database import get_db


router = APIRouter(
    prefix="/vessels",
    tags=["Vessels"]
)


@router.post(
    "/positions",
    response_model=schemas.VesselPositionResponse
)
def create_vessel_position(
    position: schemas.VesselPositionCreate,
    db: Session = Depends(get_db)
):
    db_position = models.VesselPosition(
        mmsi=position.mmsi,
        latitude=position.latitude,
        longitude=position.longitude,
        speed_over_ground=position.speed_over_ground,
        course_over_ground=position.course_over_ground,
        heading=position.heading,
        vessel_name=position.vessel_name,
        vessel_type=position.vessel_type,
        timestamp=position.timestamp
    )

    db.add(db_position)
    db.commit()
    db.refresh(db_position)

    return db_position


@router.get("/positions")
def get_vessel_positions(
    limit: int = 100,
    db: Session = Depends(get_db)
):
    if limit < 1 or limit > 1000:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 1000"
        )

    return (
        db.query(models.VesselPosition)
        .order_by(
            models.VesselPosition.timestamp.desc()
        )
        .limit(limit)
        .all()
    )


@router.get("/{mmsi}/positions")
def get_vessel_history(
    mmsi: str,
    db: Session = Depends(get_db)
):
    positions = (
        db.query(models.VesselPosition)
        .filter(
            models.VesselPosition.mmsi == mmsi
        )
        .order_by(
            models.VesselPosition.timestamp.asc()
        )
        .all()
    )

    if not positions:
        raise HTTPException(
            status_code=404,
            detail="No vessel positions found"
        )

    return positions