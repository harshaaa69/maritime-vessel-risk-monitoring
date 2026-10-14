
import pandas as pd

from backend.services.collision_risk import (
    MAX_TIME_GAP_MINUTES,
    get_nearest_vessel_position,
    load_collision_datasets
)


def main():
    vessels, events = load_collision_datasets()

    vessels["t"] = pd.to_datetime(
        vessels["t"],
        utc=True,
        errors="coerce"
    )

    events["t"] = pd.to_datetime(
        events["t"],
        utc=True,
        errors="coerce"
    )

    vessel_groups = {
        vessel_id: group.copy()
        for vessel_id, group in vessels.groupby("vessel_id")
    }

    records = []

    for event in events.to_dict(orient="records"):
        vessel_id1 = int(event["vessel_id1"])
        vessel_id2 = int(event["vessel_id2"])
        event_time = pd.Timestamp(event["t"])

        gaps = []
        reasons = []

        for vessel_id in [vessel_id1, vessel_id2]:
            vessel_data = vessel_groups.get(vessel_id)

            if vessel_data is None or vessel_data.empty:
                gaps.append(None)
                reasons.append("Vessel missing")
                continue

            time_gaps = (
                vessel_data["t"] - event_time
            ).abs().dt.total_seconds() / 60

            nearest_gap = time_gaps.min()

            if pd.isna(nearest_gap):
                gaps.append(None)
                reasons.append("Timestamp missing")
                continue

            gaps.append(float(nearest_gap))

            if nearest_gap > MAX_TIME_GAP_MINUTES:
                reasons.append("Outside time tolerance")
            else:
                position = get_nearest_vessel_position(
                    vessels,
                    vessel_id,
                    event_time
                )

                if position is None:
                    reasons.append("Invalid navigation data")
                else:
                    reasons.append("Valid")

        valid = (
            vessel_id1 != vessel_id2
            and all(reason == "Valid" for reason in reasons)
        )

        records.append(
            {
                "event_id": event["proximity_event_id"],
                "vessel_id1": vessel_id1,
                "vessel_id2": vessel_id2,
                "gap_1_minutes": gaps[0],
                "gap_2_minutes": gaps[1],
                "reason_1": reasons[0],
                "reason_2": reasons[1],
                "valid": valid
            }
        )

    result = pd.DataFrame(records)

    print("\nCOLLISION EVENT VALIDATION")
    print("=" * 55)

    print("Total events:", len(result))
    print("Valid events:", int(result["valid"].sum()))
    print("Skipped events:", int((~result["valid"]).sum()))
    print("Time tolerance:", MAX_TIME_GAP_MINUTES, "minutes")

    print("\nSKIPPED EVENT REASONS")

    skipped = result[~result["valid"]]

    if skipped.empty:
        print("No skipped events")
    else:
        print(
            pd.concat(
                [
                    skipped["reason_1"],
                    skipped["reason_2"]
                ]
            ).value_counts().to_string()
        )

    print("\nTIME GAP STATISTICS")

    for column in [
        "gap_1_minutes",
        "gap_2_minutes"
    ]:
        print(f"\n{column}")

        print(
            result[column]
            .describe(
                percentiles=[0.5, 0.9, 0.95, 0.99]
            )
            .round(4)
            .to_string()
        )

    print("\nEVENT COVERAGE BY TIME LIMIT")

    for threshold in [0, 1, 2, 5, 10, 15, 30]:
        count = int(
            (
                (result["gap_1_minutes"] <= threshold)
                & (result["gap_2_minutes"] <= threshold)
            ).sum()
        )

        print(
            f"{threshold:>2} minutes: "
            f"{count}/{len(result)}"
        )

    print("\nFIRST 10 SKIPPED EVENTS")

    if not skipped.empty:
        print(
            skipped.head(10).to_string(index=False)
        )


if __name__ == "__main__":
    main()
