
import math
from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "processed_vessel_positions.csv"
)

EARTH_RADIUS_KM = 6371.0088

STOP_SPEED_KNOTS = 0.5
MIN_STOP_MINUTES = 15
MAX_OBSERVATION_GAP_MINUTES = 10

MIN_REFERENCE_DISTANCE_KM = 0.25
MIN_DEVIATION_DISTANCE_KM = 0.5
MIN_DEVIATION_ANGLE_DEGREES = 30


def haversine_km(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(
        math.radians,
        [lat1, lon1, lat2, lon2],
    )

    delta_lat = lat2 - lat1
    delta_lon = lon2 - lon1

    value = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    value = min(1.0, max(0.0, value))

    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(value))


def bearing_degrees(lat1, lon1, lat2, lon2):
    latitude1 = math.radians(lat1)
    latitude2 = math.radians(lat2)
    longitude_difference = math.radians(lon2 - lon1)

    x = math.sin(longitude_difference) * math.cos(latitude2)

    y = (
        math.cos(latitude1) * math.sin(latitude2)
        - math.sin(latitude1)
        * math.cos(latitude2)
        * math.cos(longitude_difference)
    )

    return math.degrees(math.atan2(x, y)) % 360


def angle_difference(first, second):
    return abs((first - second + 180) % 360 - 180)


def cross_track_distance_km(start, end, position):
    reference_distance = haversine_km(
        start["lat"],
        start["lon"],
        end["lat"],
        end["lon"],
    )

    if reference_distance < MIN_REFERENCE_DISTANCE_KM:
        return None

    distance = haversine_km(
        start["lat"],
        start["lon"],
        position["lat"],
        position["lon"],
    )

    first_bearing = math.radians(
        bearing_degrees(
            start["lat"],
            start["lon"],
            position["lat"],
            position["lon"],
        )
    )

    reference_bearing = math.radians(
        bearing_degrees(
            start["lat"],
            start["lon"],
            end["lat"],
            end["lon"],
        )
    )

    value = (
        math.sin(distance / EARTH_RADIUS_KM)
        * math.sin(first_bearing - reference_bearing)
    )

    value = max(-1.0, min(1.0, value))

    return abs(
        math.asin(value) * EARTH_RADIUS_KM
    )


def load_behavior_data(path=DATASET_PATH):
    columns = [
        "vessel_id",
        "t",
        "lat",
        "lon",
        "speed",
        "course",
    ]

    dataframe = pd.read_csv(path, usecols=columns)

    input_records = len(dataframe)

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        utc=True,
        errors="coerce",
    )

    for column in ["vessel_id", "lat", "lon", "speed", "course"]:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    dataframe = dataframe.dropna(subset=columns).copy()

    dataframe = dataframe[
        dataframe["lat"].between(-90, 90)
        & dataframe["lon"].between(-180, 180)
        & dataframe["speed"].between(0, 100)
        & dataframe["course"].between(0, 360)
        & (dataframe["vessel_id"] > 0)
        & (dataframe["vessel_id"] % 1 == 0)
    ].copy()

    dataframe["vessel_id"] = dataframe["vessel_id"].astype(int)

    dataframe = (
        dataframe
        .sort_values(["vessel_id", "t"], kind="stable")
        .drop_duplicates(
            subset=["vessel_id", "t"],
            keep="last",
        )
        .reset_index(drop=True)
    )

    return dataframe, input_records


def detect_prolonged_stops(dataframe):
    events = []

    for vessel_id, group in dataframe.groupby(
        "vessel_id",
        sort=False,
    ):
        records = group.to_dict("records")
        sequence = []

        def finish_sequence():
            if len(sequence) < 2:
                return

            duration = (
                sequence[-1]["t"] - sequence[0]["t"]
            ).total_seconds() / 60

            if duration < MIN_STOP_MINUTES:
                return

            movement = sum(
                haversine_km(
                    previous["lat"],
                    previous["lon"],
                    current["lat"],
                    current["lon"],
                )
                for previous, current in zip(
                    sequence,
                    sequence[1:],
                )
            )

            events.append({
                "vessel_id": int(vessel_id),
                "start_time": sequence[0]["t"].isoformat(),
                "end_time": sequence[-1]["t"].isoformat(),
                "observed_duration_minutes": round(duration, 2),
                "observation_count": len(sequence),
                "maximum_speed_knots": round(
                    max(item["speed"] for item in sequence),
                    2,
                ),
                "cumulative_movement_km": round(movement, 4),
            })

        for record in records:
            if record["speed"] > STOP_SPEED_KNOTS:
                finish_sequence()
                sequence = []
                continue

            if sequence:
                gap = (
                    record["t"] - sequence[-1]["t"]
                ).total_seconds() / 60

                if gap <= 0 or gap > MAX_OBSERVATION_GAP_MINUTES:
                    finish_sequence()
                    sequence = []

            sequence.append(record)

        finish_sequence()

    return events


def detect_movement_deviations(dataframe):
    events = []

    for vessel_id, group in dataframe.groupby(
        "vessel_id",
        sort=False,
    ):
        records = group.to_dict("records")

        for index in range(2, len(records)):
            start = records[index - 2]
            middle = records[index - 1]
            current = records[index]

            first_gap = (
                middle["t"] - start["t"]
            ).total_seconds() / 60

            second_gap = (
                current["t"] - middle["t"]
            ).total_seconds() / 60

            if (
                first_gap <= 0
                or second_gap <= 0
                or first_gap > MAX_OBSERVATION_GAP_MINUTES
                or second_gap > MAX_OBSERVATION_GAP_MINUTES
            ):
                continue

            first_distance = haversine_km(
                start["lat"],
                start["lon"],
                middle["lat"],
                middle["lon"],
            )

            second_distance = haversine_km(
                middle["lat"],
                middle["lon"],
                current["lat"],
                current["lon"],
            )

            if (
                first_distance < MIN_REFERENCE_DISTANCE_KM
                or second_distance < MIN_REFERENCE_DISTANCE_KM
            ):
                continue

            previous_bearing = bearing_degrees(
                start["lat"],
                start["lon"],
                middle["lat"],
                middle["lon"],
            )

            current_bearing = bearing_degrees(
                middle["lat"],
                middle["lon"],
                current["lat"],
                current["lon"],
            )

            change = angle_difference(
                previous_bearing,
                current_bearing,
            )

            cross_track = cross_track_distance_km(
                start,
                middle,
                current,
            )

            if cross_track is None:
                continue

            if (
                change < MIN_DEVIATION_ANGLE_DEGREES
                or cross_track < MIN_DEVIATION_DISTANCE_KM
            ):
                continue

            events.append({
                "vessel_id": int(vessel_id),
                "timestamp": current["t"].isoformat(),
                "latitude": round(current["lat"], 7),
                "longitude": round(current["lon"], 7),
                "bearing_change_degrees": round(change, 2),
                "cross_track_distance_km": round(cross_track, 4),
                "reference": "previous_observed_movement",
            })

    return events


def analyze_vessel_behavior(path=DATASET_PATH):
    dataframe, input_records = load_behavior_data(path)

    if dataframe.empty:
        raise ValueError("No valid AIS records available.")

    stops = detect_prolonged_stops(dataframe)
    deviations = detect_movement_deviations(dataframe)

    return {
        "dataset": Path(path).name,
        "input_records": input_records,
        "valid_records": len(dataframe),
        "unique_vessels": int(dataframe["vessel_id"].nunique()),
        "prolonged_stop_events": len(stops),
        "movement_deviation_events": len(deviations),
        "stopping_threshold_knots": STOP_SPEED_KNOTS,
        "minimum_stop_minutes": MIN_STOP_MINUTES,
        "maximum_observation_gap_minutes": (
            MAX_OBSERVATION_GAP_MINUTES
        ),
        "stop_events": stops,
        "deviation_events": deviations,
    }


def main():
    result = analyze_vessel_behavior()

    print("\nVESSEL BEHAVIOUR ANALYSIS")
    print("=" * 55)
    print(f"Input records: {result['input_records']:,}")
    print(f"Valid records: {result['valid_records']:,}")
    print(f"Unique vessels: {result['unique_vessels']:,}")
    print(
        f"Prolonged stopping events: "
        f"{result['prolonged_stop_events']:,}"
    )
    print(
        f"Movement deviation events: "
        f"{result['movement_deviation_events']:,}"
    )

    print("\nSAMPLE STOP EVENTS")
    for event in result["stop_events"][:5]:
        print(event)

    print("\nSAMPLE MOVEMENT DEVIATIONS")
    for event in result["deviation_events"][:5]:
        print(event)

    print("\nAnalysis completed.")


if __name__ == "__main__":
    main()
