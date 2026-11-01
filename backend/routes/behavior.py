
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Query

from backend.services.vessel_behavior import (
    analyze_vessel_behavior,
    load_behavior_data,
)


router = APIRouter(
    prefix="/behavior",
    tags=["Vessel Behaviour Analysis"],
)


@lru_cache(maxsize=1)
def get_behavior_analysis():
    result = analyze_vessel_behavior()
    dataframe, _ = load_behavior_data()

    vessel_ids = frozenset(
        dataframe["vessel_id"].astype(int).unique().tolist()
    )

    stops_by_vessel = {}
    deviations_by_vessel = {}

    for event in result["stop_events"]:
        vessel_id = event["vessel_id"]
        stops_by_vessel.setdefault(vessel_id, []).append(event)

    for event in result["deviation_events"]:
        vessel_id = event["vessel_id"]
        deviations_by_vessel.setdefault(vessel_id, []).append(event)

    return {
        "analysis": result,
        "vessel_ids": vessel_ids,
        "stops_by_vessel": stops_by_vessel,
        "deviations_by_vessel": deviations_by_vessel,
    }


def get_cached_behavior():
    try:
        return get_behavior_analysis()
    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=503,
            detail=f"Behaviour analysis unavailable: {error}",
        ) from error


@router.get("/summary")
def behavior_summary(
    limit: int = Query(default=20, ge=1, le=200),
):
    cached = get_cached_behavior()
    result = cached["analysis"]

    return {
        "input_records": result["input_records"],
        "valid_records": result["valid_records"],
        "unique_vessels": result["unique_vessels"],
        "prolonged_stop_events": result["prolonged_stop_events"],
        "movement_deviation_events": result["movement_deviation_events"],
        "stopping_threshold_knots": result["stopping_threshold_knots"],
        "minimum_stop_minutes": result["minimum_stop_minutes"],
        "maximum_observation_gap_minutes": result[
            "maximum_observation_gap_minutes"
        ],
        "stop_events": result["stop_events"][:limit],
        "deviation_events": result["deviation_events"][:limit],
        "interpretation": {
            "prolonged_stopping": (
                "No prolonged stopping events were detected using "
                "the configured strict stopping threshold. "
                "This does not establish that no vessel stopped."
            ),
            "movement_deviation": (
                "Movement deviations are measured against recent "
                "observed vessel movement, not a planned route."
            ),
            "low_speed": (
                "Low-speed movement requires separate assessment "
                "and must not be classified automatically as stopping."
            ),
        },
        "data_source": "historical_ais",
    }


@router.get("/vessels/{vessel_id}")
def vessel_behavior(
    vessel_id: int,
    limit: int = Query(default=100, ge=1, le=1000),
):
    if vessel_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Vessel ID must be positive.",
        )

    cached = get_cached_behavior()

    if vessel_id not in cached["vessel_ids"]:
        raise HTTPException(
            status_code=404,
            detail=f"Vessel {vessel_id} not found.",
        )

    stop_events = cached["stops_by_vessel"].get(
        vessel_id,
        [],
    )

    deviation_events = cached["deviations_by_vessel"].get(
        vessel_id,
        [],
    )

    if not stop_events and not deviation_events:
        return {
            "vessel_id": vessel_id,
            "prolonged_stop_events": 0,
            "movement_deviation_events": 0,
            "stop_events": [],
            "deviation_events": [],
            "message": (
                "No qualifying behaviour events were detected "
                "for this vessel under the current thresholds."
            ),
            "data_source": "historical_ais",
        }

    return {
        "vessel_id": vessel_id,
        "prolonged_stop_events": len(stop_events),
        "movement_deviation_events": len(deviation_events),
        "stop_events": stop_events[:limit],
        "deviation_events": deviation_events[:limit],
        "data_source": "historical_ais",
    }
