
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query, Request
from starlette.concurrency import run_in_threadpool

from backend.services.workspace_analysis import (
    WorkspaceAnalysisError,
    get_workspace_behavior_analysis,
    run_workspace_behavior_analysis,
)
from backend.services.workspace_anomaly import (
    get_workspace_anomaly_analysis,
    run_workspace_anomaly_analysis,
)
from backend.services.workspace_collision import (
    get_workspace_collision_analysis,
    run_workspace_collision_analysis,
)
from backend.services.workspace_dataset import (
    MAX_UPLOAD_BYTES,
    WorkspaceDatasetError,
    create_workspace_dataset,
    get_workspace_dataset,
    list_workspace_datasets,
)
from backend.services.workspace_prediction import (
    get_workspace_vessel_prediction,
    get_workspace_vessel_trajectory,
    get_workspace_vessels,
)


router = APIRouter(
    prefix="/workspace",
    tags=["NAVA Analytics Workspace"],
)


@router.post("/datasets", status_code=201)
async def upload_workspace_dataset(request: Request):
    content_type = request.headers.get(
        "content-type",
        "",
    ).split(";")[0].strip().lower()

    if content_type not in (
        "text/csv",
        "application/csv",
        "application/octet-stream",
    ):
        raise HTTPException(
            status_code=415,
            detail="Upload a CSV file using Content-Type: text/csv.",
        )

    filename = request.headers.get(
        "x-filename",
        "dataset.csv",
    )

    safe_filename = Path(
        filename.replace("\\", "/")
    ).name

    if not safe_filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported.",
        )

    temporary_path = None
    total_bytes = 0

    try:
        with tempfile.NamedTemporaryFile(
            mode="wb",
            prefix="nava_upload_",
            suffix=".csv",
            delete=False,
        ) as temporary_file:
            temporary_path = Path(
                temporary_file.name
            )

            async for chunk in request.stream():
                total_bytes += len(chunk)

                if total_bytes > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="CSV upload exceeds the 20 MB limit.",
                    )

                temporary_file.write(chunk)

        if total_bytes == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty.",
            )

        result = await run_in_threadpool(
            create_workspace_dataset,
            temporary_path,
            safe_filename,
            total_bytes,
        )

        return result

    except WorkspaceDatasetError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    finally:
        if (
            temporary_path is not None
            and temporary_path.exists()
        ):
            temporary_path.unlink()


@router.get("/datasets")
def workspace_datasets():
    datasets = list_workspace_datasets()

    return {
        "total_datasets": len(datasets),
        "datasets": datasets,
    }


@router.get("/datasets/{dataset_id}")
def workspace_dataset_detail(dataset_id: str):
    result = get_workspace_dataset(dataset_id)

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Workspace dataset not found.",
        )

    return result


@router.post("/datasets/{dataset_id}/analyze")
async def analyze_workspace_dataset(dataset_id: str):
    try:
        return await run_in_threadpool(
            run_workspace_behavior_analysis,
            dataset_id,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to analyse dataset: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/analysis")
def workspace_analysis_result(dataset_id: str):
    try:
        return get_workspace_behavior_analysis(
            dataset_id
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=503,
            detail=f"Analysis results unavailable: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/vessels")
def workspace_vessel_list(
    dataset_id: str,
    limit: int = Query(default=1000, ge=1, le=1000),
):
    try:
        return get_workspace_vessels(
            dataset_id,
            limit=limit,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to retrieve workspace vessels: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/vessels/{vessel_id}/trajectory")
def workspace_vessel_trajectory(
    dataset_id: str,
    vessel_id: int,
    limit: int = Query(default=500, ge=1, le=1000),
):
    if vessel_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Vessel ID must be a positive integer.",
        )

    try:
        return get_workspace_vessel_trajectory(
            dataset_id,
            vessel_id,
            limit=limit,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to retrieve vessel trajectory: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/vessels/{vessel_id}/prediction")
def workspace_vessel_prediction(
    dataset_id: str,
    vessel_id: int,
    horizon_minutes: int = Query(default=15, ge=1, le=60),
    step_minutes: int = Query(default=5, ge=1, le=60),
):
    if vessel_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Vessel ID must be a positive integer.",
        )

    if step_minutes > horizon_minutes:
        raise HTTPException(
            status_code=422,
            detail="Prediction interval cannot exceed the horizon.",
        )

    try:
        return get_workspace_vessel_prediction(
            dataset_id,
            vessel_id,
            horizon_minutes=horizon_minutes,
            step_minutes=step_minutes,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to generate prediction: {error}",
        ) from error


@router.post("/datasets/{dataset_id}/anomalies/analyze")
async def analyze_workspace_anomalies(dataset_id: str):
    try:
        return await run_in_threadpool(
            run_workspace_anomaly_analysis,
            dataset_id,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to run anomaly detection: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/anomalies")
def workspace_anomaly_results(dataset_id: str):
    try:
        return get_workspace_anomaly_analysis(
            dataset_id
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=503,
            detail=f"Anomaly results unavailable: {error}",
        ) from error


@router.post("/datasets/{dataset_id}/collisions/analyze")
async def analyze_workspace_collisions(dataset_id: str):
    try:
        return await run_in_threadpool(
            run_workspace_collision_analysis,
            dataset_id,
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to run collision assessment: {error}",
        ) from error


@router.get("/datasets/{dataset_id}/collisions")
def workspace_collision_results(dataset_id: str):
    try:
        return get_workspace_collision_analysis(
            dataset_id
        )

    except WorkspaceAnalysisError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error

    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=503,
            detail=f"Collision results unavailable: {error}",
        ) from error
