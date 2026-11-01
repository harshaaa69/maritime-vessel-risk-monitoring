
import math
from bisect import bisect_left
from pathlib import Path

import pandas as pd

from backend.services.trajectory_prediction import predict_position


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "processed_vessel_positions.csv"
)

HORIZONS_MINUTES = (5, 10, 15)
TOLERANCE_MINUTES = 2
EARTH_RADIUS_KM = 6371.0088


def haversine_distance(lat1, lon1, lat2, lon2):
    latitude1 = math.radians(lat1)
    latitude2 = math.radians(lat2)
    latitude_difference = latitude2 - latitude1
    longitude_difference = math.radians(lon2 - lon1)

    value = (
        math.sin(latitude_difference / 2) ** 2
        + math.cos(latitude1)
        * math.cos(latitude2)
        * math.sin(longitude_difference / 2) ** 2
    )

    value = min(1.0, max(0.0, value))

    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(value))


def load_evaluation_data(path=DATASET_PATH):
    columns = [
        "vessel_id",
        "t",
        "lat",
        "lon",
        "speed",
        "course",
    ]

    dataframe = pd.read_csv(
        path,
        usecols=columns,
    )

    input_records = len(dataframe)

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        utc=True,
        errors="coerce",
    )

    for column in ["lat", "lon", "speed", "course"]:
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
    ].copy()

    dataframe = dataframe.sort_values(
        ["vessel_id", "t"]
    ).drop_duplicates(
        subset=["vessel_id", "t"],
        keep="last",
    )

    dataframe = dataframe.reset_index(drop=True)

    return dataframe, input_records


def evaluate_predictions(dataframe):
    results = {
        horizon: {
            "errors": [],
            "time_offsets": [],
            "vessels": set(),
        }
        for horizon in HORIZONS_MINUTES
    }

    tolerance = pd.Timedelta(
        minutes=TOLERANCE_MINUTES
    )

    for vessel_id, group in dataframe.groupby(
        "vessel_id",
        sort=False,
    ):
        group = group.sort_values("t")

        timestamps = group["t"].tolist()
        latitudes = group["lat"].tolist()
        longitudes = group["lon"].tolist()
        speeds = group["speed"].tolist()
        courses = group["course"].tolist()

        for index in range(len(group) - 1):
            reference_time = timestamps[index]

            for horizon in HORIZONS_MINUTES:
                target_time = reference_time + pd.Timedelta(
                    minutes=horizon
                )

                insertion = bisect_left(
                    timestamps,
                    target_time,
                    lo=index + 1,
                )

                candidate_indices = []

                for candidate in (
                    insertion - 1,
                    insertion,
                ):
                    if index < candidate < len(timestamps):
                        candidate_indices.append(candidate)

                if not candidate_indices:
                    continue

                actual_index = min(
                    candidate_indices,
                    key=lambda candidate: abs(
                        timestamps[candidate] - target_time
                    ),
                )

                actual_time = timestamps[actual_index]
                time_offset = abs(
                    actual_time - target_time
                )

                if time_offset > tolerance:
                    continue

                predicted = predict_position(
                    latitude=latitudes[index],
                    longitude=longitudes[index],
                    speed_knots=speeds[index],
                    course_degrees=courses[index],
                    horizon_minutes=horizon,
                )

                error_km = haversine_distance(
                    predicted["latitude"],
                    predicted["longitude"],
                    latitudes[actual_index],
                    longitudes[actual_index],
                )

                results[horizon]["errors"].append(error_km)
                results[horizon]["time_offsets"].append(
                    time_offset.total_seconds() / 60
                )
                results[horizon]["vessels"].add(vessel_id)

    return results


def print_report(results, input_records, valid_records):
    print("\n" + "=" * 66)
    print("VESSEL TRAJECTORY PREDICTION EVALUATION")
    print("=" * 66)

    print("Method: Constant Velocity Geodesic")
    print(f"Input records: {input_records:,}")
    print(f"Valid records after cleaning: {valid_records:,}")
    print(
        f"Target timestamp tolerance: "
        f"±{TOLERANCE_MINUTES} minutes"
    )

    for horizon in HORIZONS_MINUTES:
        result = results[horizon]
        errors = sorted(result["errors"])
        count = len(errors)

        print("\n" + "-" * 66)
        print(f"PREDICTION HORIZON: {horizon} MINUTES")
        print("-" * 66)

        print(f"Matched prediction pairs: {count:,}")
        print(
            f"Vessels represented: "
            f"{len(result['vessels']):,}"
        )

        if count == 0:
            print("No qualifying future observations.")
            continue

        mean_error = sum(errors) / count
        median_error = errors[count // 2]

        if count % 2 == 0:
            median_error = (
                errors[count // 2 - 1]
                + errors[count // 2]
            ) / 2

        p90_index = max(
            0,
            math.ceil(count * 0.90) - 1,
        )

        rmse = math.sqrt(
            sum(error ** 2 for error in errors) / count
        )

        mean_time_offset = (
            sum(result["time_offsets"]) / count
        )

        print(f"Mean error: {mean_error:.4f} km")
        print(f"Median error: {median_error:.4f} km")
        print(f"90th percentile error: {errors[p90_index]:.4f} km")
        print(f"RMSE: {rmse:.4f} km")
        print(
            f"Mean target time offset: "
            f"{mean_time_offset:.3f} minutes"
        )

    print("\n" + "=" * 66)
    print("Evaluation completed.")
    print("=" * 66)


def main():
    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            f"AIS dataset not found: {DATASET_PATH}"
        )

    dataframe, input_records = load_evaluation_data()

    if dataframe.empty:
        raise ValueError(
            "No valid AIS observations are available."
        )

    results = evaluate_predictions(dataframe)

    print_report(
        results,
        input_records,
        len(dataframe),
    )


if __name__ == "__main__":
    main()
