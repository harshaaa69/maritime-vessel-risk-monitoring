
from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_ROOT / "data" / "processed"

VESSEL_PATH = DATA_DIR / "processed_vessel_positions.csv"
EVENT_PATH = DATA_DIR / "processed_proximity_events.csv"

THRESHOLDS_MINUTES = [1, 2, 5, 10, 15, 30, 60]


def main():
    if not VESSEL_PATH.exists() or not EVENT_PATH.exists():
        print("Processed datasets are missing.")
        return

    vessels = pd.read_csv(VESSEL_PATH)
    events = pd.read_csv(EVENT_PATH)

    vessels["t"] = pd.to_datetime(
        vessels["t"],
        errors="coerce",
        utc=True
    )

    events["t"] = pd.to_datetime(
        events["t"],
        errors="coerce",
        utc=True
    )

    vessels["vessel_id"] = pd.to_numeric(
        vessels["vessel_id"],
        errors="coerce"
    )

    for column in ["vessel_id1", "vessel_id2"]:
        events[column] = pd.to_numeric(
            events[column],
            errors="coerce"
        )

    vessels = vessels.dropna(
        subset=["vessel_id", "t"]
    ).copy()

    events = events.dropna(
        subset=["vessel_id1", "vessel_id2", "t"]
    ).copy()

    vessels["vessel_id"] = vessels["vessel_id"].astype("int64")

    for column in ["vessel_id1", "vessel_id2"]:
        events[column] = events[column].astype("int64")

    positions = vessels[
        ["vessel_id", "t"]
    ].rename(
        columns={
            "t": "position_time"
        }
    ).sort_values("position_time")

    results = events[
        ["vessel_id1", "vessel_id2", "t"]
    ].copy()

    results = results.rename(
        columns={
            "t": "event_time"
        }
    )

    for number in [1, 2]:
        column = f"vessel_id{number}"

        left = results[
            [column, "event_time"]
        ].reset_index().sort_values("event_time")

        matched = pd.merge_asof(
            left,
            positions,
            left_on="event_time",
            right_on="position_time",
            left_by=column,
            right_by="vessel_id",
            direction="nearest"
        )

        matched = matched.sort_values("index")

        time_difference = (
            matched["event_time"]
            - matched["position_time"]
        ).abs().dt.total_seconds() / 60

        results[f"gap_vessel_{number}_minutes"] = (
            time_difference.to_numpy()
        )

    print("\nAIS TIMESTAMP VALIDATION")
    print("=" * 45)

    print("AIS position records:", len(vessels))
    print("Unique vessels:", vessels["vessel_id"].nunique())
    print("Proximity events:", len(events))

    both_matched = results[
        [
            "gap_vessel_1_minutes",
            "gap_vessel_2_minutes"
        ]
    ].notna().all(axis=1)

    print("\nEVENT MATCHING")
    print("Both vessels matched:", int(both_matched.sum()))
    print("Unmatched events:", int((~both_matched).sum()))

    print("\nTIMESTAMP GAP STATISTICS")

    for number in [1, 2]:
        column = f"gap_vessel_{number}_minutes"
        gaps = results[column].dropna()

        print(f"\nVessel {number}")

        if gaps.empty:
            print("No matching AIS positions")
            continue

        print("Median gap:", round(float(gaps.median()), 2))
        print("Mean gap:", round(float(gaps.mean()), 2))
        print("90th percentile:", round(float(gaps.quantile(0.9)), 2))
        print("95th percentile:", round(float(gaps.quantile(0.95)), 2))
        print("Maximum gap:", round(float(gaps.max()), 2))

    print("\nEVENTS WITH BOTH VESSELS WITHIN TIME LIMIT")

    for threshold in THRESHOLDS_MINUTES:
        valid = (
            (results["gap_vessel_1_minutes"] <= threshold)
            & (results["gap_vessel_2_minutes"] <= threshold)
        )

        count = int(valid.sum())
        percentage = (
            count / len(results) * 100
            if len(results) > 0
            else 0
        )

        print(
            f"Within {threshold:>2} minutes: "
            f"{count} events ({percentage:.2f}%)"
        )


if __name__ == "__main__":
    main()
