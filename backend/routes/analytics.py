from fastapi import APIRouter, HTTPException

from backend.services.feature_engineering import (
    engineer_anomaly_features,
    get_eda_summary,
    get_vessel_feature_summary
)


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"]
)


@router.post("/generate-features")
def generate_features():
    try:
        dataframe = (
            engineer_anomaly_features()
        )

        return {
            "message": (
                "Anomaly features generated successfully"
            ),
            "rows": int(
                len(dataframe)
            ),
            "columns": int(
                dataframe.shape[1]
            ),
            "output_file": (
                "feature_engineered_vessel_positions.csv"
            )
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/eda-summary")
def eda_summary():
    try:
        return get_eda_summary()

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/vessel/{vessel_id}")
def vessel_feature_summary(
    vessel_id: int
):
    try:
        result = (
            get_vessel_feature_summary(
                vessel_id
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