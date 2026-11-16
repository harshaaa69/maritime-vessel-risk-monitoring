
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.database import Base, engine
from backend.routes import (
    alerts,
    analytics,
    anomalies,
    behavior,
    collisions,
    datasets,
    health,
    monitoring,
    predictions,
    vessels,
    workspace
)


Base.metadata.create_all(
    bind=engine
)


app = FastAPI(
    title="Maritime Vessel Risk Monitoring System",
    version="1.0.0",
    description=(
        "Backend API for vessel route anomaly detection "
        "and collision risk monitoring"
    )
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


app.include_router(
    health.router
)

app.include_router(
    vessels.router
)

app.include_router(
    datasets.router
)

app.include_router(
    analytics.router
)

app.include_router(
    anomalies.router
)

app.include_router(
    behavior.router
)

app.include_router(
    collisions.router
)

app.include_router(
    monitoring.router
)

app.include_router(
    alerts.router
)

app.include_router(
    predictions.router
)

app.include_router(
    workspace.router
)


@app.get("/")
def root():
    return {
        "message": (
            "Maritime Vessel Risk Monitoring API is running"
        )
    }
