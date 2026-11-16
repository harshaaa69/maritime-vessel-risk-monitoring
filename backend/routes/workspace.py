
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from starlette.concurrency import run_in_threadpool

from backend.services.workspace_analysis import (
    WorkspaceAnalysisError,
    get_workspace_behavior_analysis,
    run_workspace_behavior_analysis,
)
from backend.services.workspace_dataset import (
    MAX_UPLOAD_BYTES,
    WorkspaceDatasetError,
    create_workspace_dataset,
    get_workspace_dataset,
    list_workspace_datasets,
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
        result = await run_in_threadpool(
            run_workspace_behavior_analysis,
            dataset_id,
        )

        return result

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
