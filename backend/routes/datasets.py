from fastapi import APIRouter, HTTPException

from backend.services.ais_preprocessor import (
    get_trajectory_summary,
    inspect_dataset,
    load_ais_dataset,
    preprocess_all_datasets
)


router = APIRouter(
    prefix="/datasets",
    tags=["Datasets"]
)


@router.get("/inspect/{filename}")
def inspect_ais_dataset(
    filename: str
):
    try:
        dataframe = load_ais_dataset(
            filename
        )

        return inspect_dataset(
            dataframe
        )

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


@router.post("/preprocess")
def preprocess_datasets():
    try:
        return preprocess_all_datasets()

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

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


@router.get("/trajectory-summary")
def trajectory_summary():
    try:
        return get_trajectory_summary()

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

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