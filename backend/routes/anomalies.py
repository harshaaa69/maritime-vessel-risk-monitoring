from fastapi import APIRouter, HTTPException

from backend.services.anomaly_detector import (
    get_anomaly_summary,
    get_vessel_anomalies,
    train_anomaly_model
)


router = APIRouter(
    prefix="/anomalies",
    tags=["Route Anomalies"]
)


@router.post("/train")
def train_model():
    try:
        return train_anomaly_model()

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/summary")
def anomaly_summary():
    try:
        return get_anomaly_summary()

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


@router.get("/vessel/{vessel_id}")
def vessel_anomalies(
    vessel_id: int
):
    try:
        result = get_vessel_anomalies(
            vessel_id
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Vessel not found"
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