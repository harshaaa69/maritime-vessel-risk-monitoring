
from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]

DATA_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "processed_vessel_positions.csv"
)


def main():
    if not DATA_PATH.exists():
        print("Processed vessel dataset not found.")
        return

    dataframe = pd.read_csv(DATA_PATH)

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe = dataframe.sort_values(
        ["vessel_id", "t"]
    ).copy()

    dataframe["gap_seconds"] = (
        dataframe.groupby("vessel_id")["t"]
        .diff()
        .dt.total_seconds()
    )

    dataframe["distance_km"] = pd.to_numeric(
        dataframe["distance_from_previous_km"],
        errors="coerce"
    )

    gaps = dataframe["gap_seconds"].dropna()

    positive_gaps = gaps[gaps > 0]

    print("\nAIS MOVEMENT DIAGNOSTICS")
    print("=" * 55)

    print("Total positions:", len(dataframe))
    print("Unique vessels:", dataframe["vessel_id"].nunique())

    print("\nTIMESTAMP SAMPLES")
    print(
        dataframe[
            ["vessel_id", "t"]
        ].head(10).to_string(index=False)
    )

    print("\nTIME GAP STATISTICS IN SECONDS")

    if not positive_gaps.empty:
        print(
            positive_gaps.describe(
                percentiles=[
                    0.01,
                    0.25,
                    0.50,
                    0.75,
                    0.95,
                    0.99
                ]
            ).to_string()
        )

    print("\nTIME GAP COUNTS")

    print("Zero gaps:", int((gaps == 0).sum()))

    print(
        "Less than 1 second:",
        int(((gaps > 0) & (gaps < 1)).sum())
    )

    print(
        "Between 1 and 60 seconds:",
        int(((gaps >= 1) & (gaps < 60)).sum())
    )

    print(
        "60 seconds or more:",
        int((gaps >= 60).sum())
    )

    print("\nDISPLACEMENT WITH SUB-SECOND GAPS")

    suspicious = dataframe.loc[
        (dataframe["gap_seconds"] > 0)
        & (dataframe["gap_seconds"] < 1)
        & (dataframe["distance_km"] > 0.1)
    ].copy()

    print("Suspicious records:", len(suspicious))

    print(
        suspicious[
            [
                "vessel_id",
                "t",
                "gap_seconds",
                "distance_km",
                "speed"
            ]
        ].head(15).to_string(index=False)
    )

    print("\nREPORTED SPEED STATISTICS")

    print(
        pd.to_numeric(
            dataframe["speed"],
            errors="coerce"
        ).describe().to_string()
    )


if __name__ == "__main__":
    main()
