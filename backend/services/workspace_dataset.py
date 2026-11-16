
import csv
import json
import math
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
WORKSPACE_ROOT = PROJECT_ROOT / "data" / "workspaces"

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_INVALID_EXAMPLES = 5

REQUIRED_FIELDS = (
    "vessel_id",
    "t",
    "lat",
    "lon",
    "speed",
    "course",
)

OUTPUT_FIELDS = REQUIRED_FIELDS + ("heading",)

COLUMN_ALIASES = {
    "vessel_id": ("vessel_id", "vesselid", "mmsi"),
    "t": ("t", "timestamp", "time", "datetime", "base_datetime"),
    "lat": ("lat", "latitude"),
    "lon": ("lon", "longitude", "lng", "long"),
    "speed": ("speed", "sog", "speed_knots"),
    "course": ("course", "cog", "course_degrees"),
    "heading": ("heading", "true_heading"),
}


class WorkspaceDatasetError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.status_code = status_code


def normalize_column_name(value):
    return (
        str(value)
        .strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
    )


def resolve_columns(fieldnames):
    available = {}

    for fieldname in fieldnames:
        normalized = normalize_column_name(fieldname)

        if normalized in available:
            raise WorkspaceDatasetError(
                f"Duplicate normalized column name: {normalized}"
            )

        available[normalized] = fieldname

    mapping = {}
    missing = []

    for target, aliases in COLUMN_ALIASES.items():
        match = next(
            (available[alias] for alias in aliases if alias in available),
            None,
        )

        if match is None:
            if target in REQUIRED_FIELDS:
                missing.append(target)
        else:
            mapping[target] = match

    if missing:
        raise WorkspaceDatasetError(
            "Missing required AIS columns: " + ", ".join(missing)
        )

    return mapping


def parse_number(value, field):
    try:
        number = float(str(value).strip())
    except (TypeError, ValueError):
        raise ValueError(f"Invalid {field}") from None

    if not math.isfinite(number):
        raise ValueError(f"Invalid {field}")

    return number


def parse_timestamp(value):
    text = str(value).strip()

    if not text:
        raise ValueError("Missing timestamp")

    parsed = pd.to_datetime(
        text,
        utc=True,
        errors="coerce",
    )

    if pd.isna(parsed):
        raise ValueError("Invalid timestamp")

    return parsed.isoformat()


def normalize_row(row, mapping):
    raw_id = parse_number(
        row[mapping["vessel_id"]],
        "vessel ID",
    )

    if raw_id <= 0 or not raw_id.is_integer():
        raise ValueError("Vessel ID must be a positive integer")

    vessel_id = int(raw_id)

    latitude = parse_number(
        row[mapping["lat"]],
        "latitude",
    )

    longitude = parse_number(
        row[mapping["lon"]],
        "longitude",
    )

    speed = parse_number(
        row[mapping["speed"]],
        "speed",
    )

    course = parse_number(
        row[mapping["course"]],
        "course",
    )

    if not -90 <= latitude <= 90:
        raise ValueError("Latitude outside valid range")

    if not -180 <= longitude <= 180:
        raise ValueError("Longitude outside valid range")

    if not 0 <= speed <= 100:
        raise ValueError("Speed outside supported range")

    if not 0 <= course <= 360:
        raise ValueError("Course outside valid range")

    heading = ""

    if "heading" in mapping:
        raw_heading = str(
            row.get(mapping["heading"], "")
        ).strip()

        if raw_heading:
            heading_number = parse_number(
                raw_heading,
                "heading",
            )

            if 0 <= heading_number <= 360:
                heading = heading_number
            elif heading_number != 511:
                raise ValueError("Heading outside valid range")

    return {
        "vessel_id": vessel_id,
        "t": parse_timestamp(row[mapping["t"]]),
        "lat": latitude,
        "lon": longitude,
        "speed": speed,
        "course": course,
        "heading": heading,
    }


def validate_and_normalize_csv(source_path, output_path):
    total_rows = 0
    valid_rows = 0
    invalid_rows = 0
    invalid_examples = []
    vessel_ids = set()
    earliest = None
    latest = None

    try:
        with (
            source_path.open(
                "r",
                encoding="utf-8-sig",
                newline="",
            ) as source,
            output_path.open(
                "w",
                encoding="utf-8",
                newline="",
            ) as output,
        ):
            reader = csv.DictReader(source)

            if not reader.fieldnames:
                raise WorkspaceDatasetError(
                    "The CSV file is empty or has no header."
                )

            mapping = resolve_columns(reader.fieldnames)

            writer = csv.DictWriter(
                output,
                fieldnames=OUTPUT_FIELDS,
            )
            writer.writeheader()

            for row_number, row in enumerate(reader, start=2):
                total_rows += 1

                try:
                    if None in row:
                        raise ValueError(
                            "Row contains extra CSV values"
                        )

                    if any(
                        row.get(mapping[field]) is None
                        for field in REQUIRED_FIELDS
                    ):
                        raise ValueError(
                            "Row is missing required values"
                        )

                    normalized = normalize_row(row, mapping)

                except (ValueError, TypeError, KeyError) as error:
                    invalid_rows += 1

                    if len(invalid_examples) < MAX_INVALID_EXAMPLES:
                        invalid_examples.append({
                            "row": row_number,
                            "reason": str(error),
                        })

                    continue

                writer.writerow({
                    field: str(normalized[field])
                    for field in OUTPUT_FIELDS
                })

                valid_rows += 1
                vessel_ids.add(normalized["vessel_id"])

                timestamp = normalized["t"]

                if earliest is None or timestamp < earliest:
                    earliest = timestamp

                if latest is None or timestamp > latest:
                    latest = timestamp

    except UnicodeError as error:
        raise WorkspaceDatasetError(
            "The CSV must use UTF-8 encoding."
        ) from error
    except csv.Error as error:
        raise WorkspaceDatasetError(
            f"Unable to parse CSV: {error}"
        ) from error

    if total_rows == 0:
        raise WorkspaceDatasetError(
            "The CSV contains no data rows."
        )

    if valid_rows == 0:
        raise WorkspaceDatasetError(
            "No valid AIS observations were found."
        )

    return {
        "total_rows": total_rows,
        "valid_rows": valid_rows,
        "invalid_rows": invalid_rows,
        "unique_vessels": len(vessel_ids),
        "start_time": earliest,
        "end_time": latest,
        "invalid_examples": invalid_examples,
        "column_mapping": mapping,
    }


def create_workspace_dataset(
    uploaded_path,
    original_filename,
    uploaded_bytes,
):
    dataset_id = str(uuid.uuid4())
    destination = WORKSPACE_ROOT / dataset_id

    destination.mkdir(
        parents=True,
        exist_ok=False,
    )

    try:
        source_path = destination / "source.csv"
        normalized_path = destination / "normalized.csv"
        metadata_path = destination / "metadata.json"

        shutil.move(
            str(uploaded_path),
            str(source_path),
        )

        validation = validate_and_normalize_csv(
            source_path,
            normalized_path,
        )

        filename = Path(
            str(original_filename).replace("\\", "/")
        ).name

        metadata = {
            "dataset_id": dataset_id,
            "filename": filename,
            "uploaded_at": datetime.now(
                timezone.utc
            ).isoformat(),
            "size_bytes": uploaded_bytes,
            "status": "validated",
            "analysis_status": "not_started",
            "validation": validation,
        }

        with metadata_path.open(
            "w",
            encoding="utf-8",
        ) as file:
            json.dump(
                metadata,
                file,
                indent=2,
            )

        return metadata

    except Exception:
        shutil.rmtree(
            destination,
            ignore_errors=True,
        )
        raise


def get_workspace_dataset(dataset_id):
    try:
        parsed_id = str(uuid.UUID(dataset_id))
    except (ValueError, AttributeError):
        return None

    if parsed_id != dataset_id:
        return None

    metadata_path = (
        WORKSPACE_ROOT
        / dataset_id
        / "metadata.json"
    )

    if not metadata_path.is_file():
        return None

    with metadata_path.open(
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)


def list_workspace_datasets():
    if not WORKSPACE_ROOT.is_dir():
        return []

    datasets = []

    for directory in WORKSPACE_ROOT.iterdir():
        if not directory.is_dir():
            continue

        metadata = get_workspace_dataset(
            directory.name
        )

        if metadata is not None:
            datasets.append(metadata)

    return sorted(
        datasets,
        key=lambda item: item["uploaded_at"],
        reverse=True,
    )
