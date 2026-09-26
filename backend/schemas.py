from datetime import datetime

from pydantic import BaseModel, Field


class VesselPositionCreate(BaseModel):
    mmsi: str

    latitude: float = Field(
        ge=-90,
        le=90
    )

    longitude: float = Field(
        ge=-180,
        le=180
    )

    speed_over_ground: float | None = Field(
        default=None,
        ge=0
    )

    course_over_ground: float | None = Field(
        default=None,
        ge=0,
        le=360
    )

    heading: float | None = Field(
        default=None,
        ge=0,
        le=360
    )

    vessel_name: str | None = None
    vessel_type: str | None = None

    timestamp: datetime


class VesselPositionResponse(
    VesselPositionCreate
):
    id: int

    model_config = {
        "from_attributes": True
    }