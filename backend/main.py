from fastapi import FastAPI

from backend.routes import health


app = FastAPI(
    title="Maritime Vessel Risk Monitoring System",
    version="1.0.0",
    description=(
        "Backend API for vessel route anomaly detection "
        "and collision risk monitoring"
    )
)


app.include_router(
    health.router
)


@app.get("/")
def root():
    return {
        "message": "Maritime Vessel Risk Monitoring API is running"
    }