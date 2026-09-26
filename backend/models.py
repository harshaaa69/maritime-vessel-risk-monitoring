from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from backend.database import Base


class VesselPosition(Base):
    __tablename__ = "vessel_positions"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    mmsi: Mapped[str] = mapped_column(
        String,
        index=True,
        nullable=False
    )

    latitude: Mapped[float] = mapped_column(
        Float,
        nullable=False
    )

    longitude: Mapped[float] = mapped_column(
        Float,
        nullable=False
    )

    speed_over_ground: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    course_over_ground: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    heading: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    vessel_name: Mapped[str | None] = mapped_column(
        String,
        nullable=True
    )

    vessel_type: Mapped[str | None] = mapped_column(
        String,
        nullable=True
    )

    timestamp: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False
    )