
import pandas as pd

from backend.services.collision_risk import (
    COLLISION_RESULTS_PATH
)


def load_collision_results() -> pd.DataFrame:
    if not COLLISION_RESULTS_PATH.exists():
        raise FileNotFoundError(
            "Collision results are not available. "
            "Run POST /collisions/process first."
        )

    dataframe = pd.read_csv(
        COLLISION_RESULTS_PATH
    )

    required_columns = {
        "proximity_event_id",
        "vessel_id1",
        "vessel_id2",
        "event_time",
        "assessment_status",
        "risk_level",
        "risk_score"
    }

    missing_columns = (
        required_columns - set(dataframe.columns)
    )

    if missing_columns:
        raise ValueError(
            "Collision results have missing columns: "
            + ", ".join(sorted(missing_columns))
        )

    return dataframe


def get_collision_results_summary() -> dict:
    dataframe = load_collision_results()

    evaluated = dataframe.loc[
        dataframe["assessment_status"] == "Evaluated"
    ].copy()

    insufficient = dataframe.loc[
        dataframe["assessment_status"] == "Insufficient Data"
    ].copy()

    if len(evaluated) + len(insufficient) != len(dataframe):
        raise ValueError(
            "Collision results contain unknown assessment statuses"
        )

    if evaluated["risk_level"].isna().any():
        raise ValueError(
            "Evaluated events have missing risk levels"
        )

    if evaluated["risk_score"].isna().any():
        raise ValueError(
            "Evaluated events have missing risk scores"
        )

    if not evaluated["risk_level"].isin(
        ["High", "Medium", "Low"]
    ).all():
        raise ValueError(
            "Evaluated events contain invalid risk levels"
        )

    if insufficient["risk_level"].notna().any():
        raise ValueError(
            "Insufficient-data events must not have risk levels"
        )

    if insufficient["risk_score"].notna().any():
        raise ValueError(
            "Insufficient-data events must not have risk scores"
        )

    high_risk = int(
        (evaluated["risk_level"] == "High").sum()
    )

    medium_risk = int(
        (evaluated["risk_level"] == "Medium").sum()
    )

    low_risk = int(
        (evaluated["risk_level"] == "Low").sum()
    )

    top_events = (
        evaluated
        .sort_values(
            by="risk_score",
            ascending=False
        )
        .head(20)
        .copy()
    )

    top_events["event_time"] = (
        pd.to_datetime(
            top_events["event_time"],
            errors="coerce",
            utc=True
        )
        .dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    )

    top_events = (
        top_events
        .astype(object)
        .where(pd.notna(top_events), None)
    )

    return {
        "total_events": int(len(evaluated)),
        "source_events": int(len(dataframe)),
        "evaluated_events": int(len(evaluated)),
        "skipped_events": int(len(insufficient)),
        "insufficient_data_events": int(
            len(insufficient)
        ),
        "high_risk": high_risk,
        "medium_risk": medium_risk,
        "low_risk": low_risk,
        "results_file": COLLISION_RESULTS_PATH.name,
        "events": top_events.to_dict(orient="records")
    }
