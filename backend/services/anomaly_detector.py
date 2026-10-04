import joblib
import pandas as pd

from sklearn.ensemble import IsolationForest
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from backend.config import DATA_DIR, MODELS_DIR
from backend.services.feature_engineering import (
    engineer_anomaly_features
)


PROCESSED_DATA_DIR = DATA_DIR / "processed"

MODEL_PATH = (
    MODELS_DIR
    / "vessel_anomaly_model.joblib"
)

ANOMALY_RESULTS_PATH = (
    PROCESSED_DATA_DIR
    / "vessel_anomaly_results.csv"
)


ANOMALY_FEATURES = [
    "speed",
    "absolute_speed_change",
    "course_change",
    "distance_from_previous_km",
    "time_gap_minutes",
    "movement_rate_kmh",
    "heading_course_difference"
]


def build_anomaly_pipeline() -> Pipeline:
    return Pipeline(
        steps=[
            (
                "imputer",
                SimpleImputer(
                    strategy="median"
                )
            ),
            (
                "scaler",
                StandardScaler()
            ),
            (
                "model",
                IsolationForest(
                    n_estimators=300,
                    contamination=0.05,
                    random_state=42,
                    n_jobs=-1
                )
            )
        ]
    )


def train_anomaly_model() -> dict:
    dataframe = (
        engineer_anomaly_features()
        .copy()
    )

    missing_features = [
        feature
        for feature in ANOMALY_FEATURES
        if feature not in dataframe.columns
    ]

    if missing_features:
        raise ValueError(
            "Missing anomaly features: "
            + ", ".join(
                missing_features
            )
        )

    feature_data = dataframe[
        ANOMALY_FEATURES
    ].copy()

    if feature_data.empty:
        raise ValueError(
            "No data available for anomaly model training"
        )

    pipeline = build_anomaly_pipeline()

    pipeline.fit(
        feature_data
    )

    predictions = pipeline.predict(
        feature_data
    )

    decision_scores = (
        pipeline.decision_function(
            feature_data
        )
    )

    dataframe["anomaly_label"] = pd.Series(
        predictions,
        index=dataframe.index,
        dtype="int64"
    )

    dataframe["is_anomaly"] = (
        dataframe["anomaly_label"] == -1
    )

    dataframe["anomaly_score"] = pd.Series(
        -decision_scores,
        index=dataframe.index,
        dtype="float64"
    )

    dataframe = (
        dataframe
        .sort_values(
            by="anomaly_score",
            ascending=False
        )
        .reset_index(
            drop=True
        )
    )

    MODELS_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    joblib.dump(
        pipeline,
        MODEL_PATH
    )

    dataframe.to_csv(
        ANOMALY_RESULTS_PATH,
        index=False
    )

    total_records = int(
        len(dataframe)
    )

    anomaly_count = int(
        dataframe[
            "is_anomaly"
        ].sum()
    )

    normal_count = (
        total_records
        - anomaly_count
    )

    anomaly_percentage = (
        anomaly_count
        / total_records
        * 100
    )

    return {
        "message": (
            "Vessel route anomaly model trained successfully"
        ),
        "model": "Isolation Forest",
        "total_records": total_records,
        "normal_records": normal_count,
        "anomaly_records": anomaly_count,
        "anomaly_percentage": round(
            anomaly_percentage,
            2
        ),
        "features_used": (
            ANOMALY_FEATURES
        ),
        "model_file": (
            MODEL_PATH.name
        ),
        "results_file": (
            ANOMALY_RESULTS_PATH.name
        )
    }


def load_anomaly_results() -> pd.DataFrame:
    if not ANOMALY_RESULTS_PATH.exists():
        raise FileNotFoundError(
            "Anomaly results are not available. "
            "Train the anomaly model first."
        )

    dataframe = pd.read_csv(
        ANOMALY_RESULTS_PATH
    )

    dataframe["t"] = pd.to_datetime(
        dataframe["t"],
        errors="coerce",
        utc=True
    )

    dataframe["is_anomaly"] = (
        dataframe["is_anomaly"]
        .astype(bool)
    )

    return dataframe


def prepare_anomaly_records(
    dataframe: pd.DataFrame,
    include_distance: bool = False
) -> list[dict]:
    result = dataframe.copy()

    result["timestamp"] = (
        result["t"]
        .dt.strftime(
            "%Y-%m-%dT%H:%M:%S%z"
        )
    )

    result["anomaly_score"] = (
        pd.to_numeric(
            result["anomaly_score"],
            errors="coerce"
        )
        .round(6)
    )

    result["speed"] = pd.to_numeric(
        result["speed"],
        errors="coerce"
    )

    result["course_change"] = pd.to_numeric(
        result["course_change"],
        errors="coerce"
    )

    result[
        "absolute_speed_change"
    ] = pd.to_numeric(
        result[
            "absolute_speed_change"
        ],
        errors="coerce"
    )

    result["lat"] = pd.to_numeric(
        result["lat"],
        errors="coerce"
    )

    result["lon"] = pd.to_numeric(
        result["lon"],
        errors="coerce"
    )

    if include_distance:
        result[
            "distance_from_previous_km"
        ] = pd.to_numeric(
            result[
                "distance_from_previous_km"
            ],
            errors="coerce"
        )

    result = result.rename(
        columns={
            "lat": "latitude",
            "lon": "longitude"
        }
    )

    if include_distance:
        selected_columns = [
            "timestamp",
            "latitude",
            "longitude",
            "speed",
            "absolute_speed_change",
            "course_change",
            "distance_from_previous_km",
            "anomaly_score"
        ]
    else:
        selected_columns = [
            "vessel_id",
            "timestamp",
            "latitude",
            "longitude",
            "speed",
            "course_change",
            "absolute_speed_change",
            "anomaly_score"
        ]

    result = result[
        selected_columns
    ].copy()

    result = (
        result
        .astype(object)
        .where(
            pd.notna(result),
            None
        )
    )

    return result.to_dict(
        orient="records"
    )


def get_anomaly_summary() -> dict:
    dataframe = load_anomaly_results()

    total_records = int(
        len(dataframe)
    )

    anomaly_count = int(
        dataframe[
            "is_anomaly"
        ].sum()
    )

    normal_count = (
        total_records
        - anomaly_count
    )

    vessels_with_anomalies = int(
        dataframe.loc[
            dataframe[
                "is_anomaly"
            ],
            "vessel_id"
        ].nunique()
    )

    top_anomalies = (
        dataframe[
            dataframe[
                "is_anomaly"
            ]
        ]
        .sort_values(
            by="anomaly_score",
            ascending=False
        )
        .head(10)
        .copy()
    )

    records = prepare_anomaly_records(
        top_anomalies
    )

    return {
        "total_records": total_records,
        "normal_records": normal_count,
        "anomaly_records": anomaly_count,
        "vessels_with_anomalies": (
            vessels_with_anomalies
        ),
        "anomaly_percentage": round(
            (
                anomaly_count
                / total_records
                * 100
            ),
            2
        ),
        "top_anomalies": records
    }


def get_vessel_anomalies(
    vessel_id: int
) -> dict | None:
    dataframe = load_anomaly_results()

    vessel_data = dataframe[
        dataframe[
            "vessel_id"
        ]
        == vessel_id
    ].copy()

    if vessel_data.empty:
        return None

    anomaly_data = (
        vessel_data[
            vessel_data[
                "is_anomaly"
            ]
        ]
        .sort_values(
            by="anomaly_score",
            ascending=False
        )
        .copy()
    )

    anomalies = prepare_anomaly_records(
        anomaly_data,
        include_distance=True
    )

    total_positions = int(
        len(vessel_data)
    )

    anomaly_positions = int(
        len(anomaly_data)
    )

    anomaly_percentage = (
        anomaly_positions
        / total_positions
        * 100
    )

    return {
        "vessel_id": vessel_id,
        "total_positions": (
            total_positions
        ),
        "anomaly_positions": (
            anomaly_positions
        ),
        "anomaly_percentage": round(
            anomaly_percentage,
            2
        ),
        "anomalies": anomalies
    }