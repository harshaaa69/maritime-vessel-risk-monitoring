
from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"

ANOMALY_PATH = (
    PROCESSED_DIR / "vessel_anomaly_results.csv"
)

COLLISION_PATH = (
    PROCESSED_DIR / "collision_risk_results.csv"
)


def evaluate_anomalies():
    dataframe = pd.read_csv(ANOMALY_PATH)

    dataframe["is_anomaly"] = (
        dataframe["is_anomaly"]
        .astype(str)
        .str.lower()
        .eq("true")
    )

    features = [
        "speed",
        "absolute_speed_change",
        "course_change",
        "distance_from_previous_km",
        "time_gap_minutes",
        "movement_rate_kmh",
        "heading_course_difference"
    ]

    print("\nANOMALY MODEL EVALUATION")
    print("=" * 50)

    print("Total records:", len(dataframe))
    print(
        "Detected anomalies:",
        int(dataframe["is_anomaly"].sum())
    )

    print("\nFEATURE MEDIANS")

    result = dataframe.groupby(
        "is_anomaly"
    )[features].median().round(4)

    print(result.to_string())

    print("\nTOP 10 ANOMALY SCORES")

    top_anomalies = dataframe.sort_values(
        "anomaly_score",
        ascending=False
    ).head(10)

    print(
        top_anomalies[
            [
                "vessel_id",
                "speed",
                "course_change",
                "absolute_speed_change",
                "time_gap_minutes",
                "anomaly_score"
            ]
        ].to_string(index=False)
    )


def evaluate_collision_risk():
    dataframe = pd.read_csv(COLLISION_PATH)

    print("\nCOLLISION RISK EVALUATION")
    print("=" * 50)

    print("Total events:", len(dataframe))

    print("\nRISK DISTRIBUTION")
    print(
        dataframe["risk_level"].value_counts()
    )

    print("\nMOTION STATUS DISTRIBUTION")
    print(
        dataframe["motion_status"].value_counts()
    )

    print("\nDCPA/TCPA BY RISK LEVEL")

    summary = dataframe.groupby(
        "risk_level"
    )[
        [
            "current_distance_nm",
            "dcpa_nm",
            "tcpa_minutes",
            "relative_speed_mps"
        ]
    ].agg(
        ["median", "min", "max"]
    ).round(4)

    print(summary.to_string())

    print("\nHIGH-RISK MOTION STATUS")

    high_risk = dataframe[
        dataframe["risk_level"] == "High"
    ]

    print(
        high_risk["motion_status"].value_counts()
    )


def main():
    if not ANOMALY_PATH.exists():
        print("Anomaly results file is missing.")
        return

    if not COLLISION_PATH.exists():
        print("Collision results file is missing.")
        return

    evaluate_anomalies()
    evaluate_collision_risk()


if __name__ == "__main__":
    main()
