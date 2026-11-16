
import json
import os
import uuid
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from scipy.spatial import KDTree

from backend.services.collision_risk import (
    assess_vessel_pair,
    calculate_distance_meters,
)
from backend.services.workspace_analysis import (
    WorkspaceAnalysisError,
    get_dataset_paths,
    write_json_atomically,
)


EARTH_RADIUS_METERS = 6371008.8
NAUTICAL_MILE_METERS = 1852.0

ENCOUNTER_RADIUS_NM = 2.0
TIME_TOLERANCE_SECONDS = 60
ENCOUNTER_GROUP_MINUTES = 5
MAX_NEAREST_OBSERVATIONS = 64


def prepare_workspace_collision_data(dataset_id):
    paths = get_dataset_paths(dataset_id)

    dataframe = pd.read_csv(
        paths["normalized_path"]
    )

    required = [
        "vessel_id",
        "t",
        "lat",
        "lon",
        "speed",
        "course",
    ]

    missing = [
        column
        for column in required
        if column not in dataframe.columns
    ]

    if missing:
        raise WorkspaceAnalysisError(
            "Missing required AIS columns: "
            + ", ".join(missing),
            422,
        )

    for column in [
        "vessel_id",
        "lat",
        "lon",
        "speed",
        "course",
    ]:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True,
    )

    dataframe = dataframe.dropna(
        subset=required
    ).copy()

    dataframe = dataframe[
        dataframe["vessel_id"].gt(0)
        & dataframe["vessel_id"].mod(1).eq(0)
        & dataframe["lat"].between(-90, 90)
        & dataframe["lon"].between(-180, 180)
        & dataframe["speed"].between(0, 100)
        & dataframe["course"].between(0, 360)
    ].copy()

    if dataframe.empty:
        raise WorkspaceAnalysisError(
            "No valid vessel observations are available "
            "for collision assessment.",
            422,
        )

    dataframe["vessel_id"] = dataframe[
        "vessel_id"
    ].astype("int64")

    dataframe = (
        dataframe
        .drop_duplicates(
            subset=[
                "vessel_id",
                "t",
                "lat",
                "lon",
                "speed",
                "course",
            ]
        )
        .sort_values(
            ["t", "vessel_id"],
            kind="stable",
        )
        .reset_index(drop=True)
    )

    return dataframe


def get_cartesian_coordinates(dataframe):
    latitudes = np.radians(
        dataframe["lat"].to_numpy(dtype=float)
    )

    longitudes = np.radians(
        dataframe["lon"].to_numpy(dtype=float)
    )

    cosine = np.cos(latitudes)

    return np.column_stack([
        EARTH_RADIUS_METERS
        * cosine
        * np.cos(longitudes),
        EARTH_RADIUS_METERS
        * cosine
        * np.sin(longitudes),
        EARTH_RADIUS_METERS
        * np.sin(latitudes),
    ])


def discover_workspace_encounters(dataframe):
    if len(dataframe) < 2:
        return {
            "events": [],
            "candidate_pairs_examined": 0,
            "encounter_groups": 0,
        }

    dataframe = dataframe.copy()

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True,
    )

    if dataframe["t"].isna().any():
        raise WorkspaceAnalysisError(
            "Collision observations contain invalid timestamps.",
            422,
        )

    coordinates = get_cartesian_coordinates(
        dataframe
    )

    timestamps = np.array(
        [
            int(timestamp.timestamp())
            for timestamp in dataframe["t"]
        ],
        dtype=np.int64,
    )

    vessel_ids = dataframe[
        "vessel_id"
    ].to_numpy(dtype=np.int64)

    latitudes = dataframe[
        "lat"
    ].to_numpy(dtype=float)

    longitudes = dataframe[
        "lon"
    ].to_numpy(dtype=float)

    minute_buckets = timestamps // 60

    buckets = {}

    for index, bucket in enumerate(minute_buckets):
        buckets.setdefault(
            int(bucket),
            [],
        ).append(index)

    radius_meters = (
        ENCOUNTER_RADIUS_NM
        * NAUTICAL_MILE_METERS
    )

    angular_radius = (
        radius_meters
        / EARTH_RADIUS_METERS
    )

    chord_radius = (
        2
        * EARTH_RADIUS_METERS
        * np.sin(angular_radius / 2)
    )

    trees = {
        bucket: KDTree(
            coordinates[indices]
        )
        for bucket, indices in buckets.items()
    }

    encounters = {}
    examined_pairs = set()

    def consider_pair(index1, index2):
        if index1 == index2:
            return

        if vessel_ids[index1] == vessel_ids[index2]:
            return

        first_index = min(index1, index2)
        second_index = max(index1, index2)

        pair_key = (
            first_index,
            second_index,
        )

        if pair_key in examined_pairs:
            return

        examined_pairs.add(pair_key)

        time_gap = abs(
            int(timestamps[index1])
            - int(timestamps[index2])
        )

        if time_gap > TIME_TOLERANCE_SECONDS:
            return

        distance_meters = calculate_distance_meters(
            latitudes[index1],
            longitudes[index1],
            latitudes[index2],
            longitudes[index2],
        )

        if distance_meters > radius_meters:
            return

        if vessel_ids[index1] < vessel_ids[index2]:
            first = index1
            second = index2
        else:
            first = index2
            second = index1

        event_seconds = max(
            int(timestamps[first]),
            int(timestamps[second]),
        )

        group_seconds = (
            ENCOUNTER_GROUP_MINUTES
            * 60
        )

        group_bucket = (
            event_seconds
            // group_seconds
        )

        key = (
            int(vessel_ids[first]),
            int(vessel_ids[second]),
            group_bucket,
        )

        existing = encounters.get(key)

        if (
            existing is not None
            and existing["distance_meters"]
            <= distance_meters
        ):
            return

        encounters[key] = {
            "index1": first,
            "index2": second,
            "distance_meters": distance_meters,
            "time_gap_seconds": time_gap,
            "event_seconds": event_seconds,
        }

    def search_neighbors(
        source_bucket,
        target_bucket,
    ):
        source_indices = buckets[source_bucket]
        target_indices = buckets[target_bucket]

        source_coordinates = coordinates[
            source_indices
        ]

        target_tree = trees[target_bucket]

        neighbor_count = min(
            MAX_NEAREST_OBSERVATIONS,
            len(target_indices),
        )

        if neighbor_count == 0:
            return

        distances, positions = target_tree.query(
            source_coordinates,
            k=neighbor_count,
            distance_upper_bound=chord_radius,
            workers=1,
        )

        distances = np.asarray(
            distances
        ).reshape(
            len(source_indices),
            neighbor_count,
        )

        positions = np.asarray(
            positions
        ).reshape(
            len(source_indices),
            neighbor_count,
        )

        for local1, source_index in enumerate(source_indices):
            for local2 in range(neighbor_count):
                if not np.isfinite(
                    distances[local1, local2]
                ):
                    continue

                target_position = int(
                    positions[local1, local2]
                )

                if target_position >= len(target_indices):
                    continue

                target_index = target_indices[
                    target_position
                ]

                consider_pair(
                    source_index,
                    target_index,
                )

    for bucket in sorted(buckets):
        search_neighbors(
            bucket,
            bucket,
        )

        if bucket + 1 in buckets:
            search_neighbors(
                bucket,
                bucket + 1,
            )

            search_neighbors(
                bucket + 1,
                bucket,
            )

    results = []

    for encounter in encounters.values():
        record1 = dataframe.iloc[
            encounter["index1"]
        ]

        record2 = dataframe.iloc[
            encounter["index2"]
        ]

        vessel1 = {
            "vessel_id": int(record1["vessel_id"]),
            "lat": float(record1["lat"]),
            "lon": float(record1["lon"]),
            "speed": float(record1["speed"]),
            "course": float(record1["course"]),
            "timestamp": record1["t"].isoformat(),
        }

        vessel2 = {
            "vessel_id": int(record2["vessel_id"]),
            "lat": float(record2["lat"]),
            "lon": float(record2["lon"]),
            "speed": float(record2["speed"]),
            "course": float(record2["course"]),
            "timestamp": record2["t"].isoformat(),
        }

        assessment = assess_vessel_pair(
            vessel1,
            vessel2,
        )

        event_time = datetime.fromtimestamp(
            encounter["event_seconds"],
            tz=timezone.utc,
        ).isoformat()

        results.append({
            "vessel_id1": vessel1["vessel_id"],
            "vessel_id2": vessel2["vessel_id"],
            "event_time": event_time,
            "time_gap_seconds": encounter[
                "time_gap_seconds"
            ],
            "current_distance_nm": assessment[
                "current_distance_nm"
            ],
            "dcpa_nm": assessment["dcpa_nm"],
            "tcpa_minutes": assessment["tcpa_minutes"],
            "motion_status": assessment[
                "motion_status"
            ],
            "relative_speed_mps": assessment[
                "relative_speed_mps"
            ],
            "risk_level": assessment["risk_level"],
            "risk_score": assessment["risk_score"],
            "reason": assessment["reason"],
            "vessel_1": vessel1,
            "vessel_2": vessel2,
        })

    risk_order = {
        "High": 0,
        "Medium": 1,
        "Low": 2,
    }

    results.sort(
        key=lambda event: (
            risk_order[event["risk_level"]],
            -event["risk_score"],
            event["event_time"],
            event["vessel_id1"],
            event["vessel_id2"],
        )
    )

    return {
        "events": results,
        "candidate_pairs_examined": len(examined_pairs),
        "encounter_groups": len(encounters),
    }


def run_workspace_collision_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    dataframe = prepare_workspace_collision_data(
        dataset_id
    )

    discovery = discover_workspace_encounters(
        dataframe
    )

    events = discovery["events"]

    high = sum(
        event["risk_level"] == "High"
        for event in events
    )

    medium = sum(
        event["risk_level"] == "Medium"
        for event in events
    )

    low = sum(
        event["risk_level"] == "Low"
        for event in events
    )

    affected_vessels = {
        vessel_id
        for event in events
        for vessel_id in (
            event["vessel_id1"],
            event["vessel_id2"],
        )
    }

    completed_at = datetime.now(
        timezone.utc
    ).isoformat()

    summary = {
        "total_observations": int(
            len(dataframe)
        ),
        "unique_vessels": int(
            dataframe["vessel_id"].nunique()
        ),
        "candidate_pairs_examined": discovery[
            "candidate_pairs_examined"
        ],
        "discovered_encounters": len(events),
        "evaluated_encounters": len(events),
        "high_risk": high,
        "medium_risk": medium,
        "low_risk": low,
        "vessels_in_encounters": len(
            affected_vessels
        ),
    }

    result = {
        "dataset_id": dataset_id,
        "filename": paths["metadata"]["filename"],
        "analysis_type": "collision_risk",
        "status": "completed",
        "completed_at": completed_at,
        "data_source": "uploaded_historical_ais",
        "method": "bounded_nearest_neighbor_encounter_screening_cpa",
        "configuration": {
            "encounter_radius_nm": ENCOUNTER_RADIUS_NM,
            "time_tolerance_seconds": TIME_TOLERANCE_SECONDS,
            "encounter_group_minutes": ENCOUNTER_GROUP_MINUTES,
            "max_nearest_observations": MAX_NEAREST_OBSERVATIONS,
        },
        "summary": summary,
        "top_encounters": events[:50],
        "interpretation": (
            "Potential encounters were screened using up to "
            "64 nearest observations per spatial search, "
            "within a 2-nautical-mile radius and a 60-second "
            "time tolerance. Repeated observations were grouped "
            "into five-minute windows. Some encounters may not "
            "be detected in dense traffic. CPA and TCPA assume "
            "constant speed and course. Results are not "
            "confirmed collisions or navigation instructions."
        ),
    }

    directory = paths[
        "normalized_path"
    ].parent

    results_path = (
        directory
        / "collision_results.csv"
    )

    temporary_path = directory / (
        f".collision_results.{uuid.uuid4().hex}.tmp"
    )

    columns = [
        "vessel_id1",
        "vessel_id2",
        "event_time",
        "time_gap_seconds",
        "current_distance_nm",
        "dcpa_nm",
        "tcpa_minutes",
        "motion_status",
        "relative_speed_mps",
        "risk_level",
        "risk_score",
        "reason",
    ]

    try:
        pd.DataFrame(
            [
                {
                    column: event[column]
                    for column in columns
                }
                for event in events
            ],
            columns=columns,
        ).to_csv(
            temporary_path,
            index=False,
        )

        os.replace(
            temporary_path,
            results_path,
        )
    finally:
        if temporary_path.exists():
            temporary_path.unlink()

    write_json_atomically(
        directory / "collision_analysis.json",
        result,
    )

    updated_metadata = dict(
        paths["metadata"]
    )

    updated_metadata[
        "collision_analysis_status"
    ] = "completed"

    updated_metadata[
        "collision_analysis_completed_at"
    ] = completed_at

    updated_metadata[
        "collision_summary"
    ] = summary

    write_json_atomically(
        paths["metadata_path"],
        updated_metadata,
    )

    return result


def get_workspace_collision_analysis(dataset_id):
    paths = get_dataset_paths(dataset_id)

    result_path = (
        paths["normalized_path"].parent
        / "collision_analysis.json"
    )

    if not result_path.is_file():
        raise WorkspaceAnalysisError(
            "Collision analysis has not been run "
            "for this dataset.",
            404,
        )

    with result_path.open(
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)
