
import numpy as np
import pandas as pd
import pytest

from backend.services import anomaly_detector


def make_feature_data():
    rng = np.random.default_rng(42)

    count = 120

    return pd.DataFrame(
        {
            "vessel_id": np.repeat(
                np.arange(1, 13),
                10
            ),
            "t": pd.date_range(
                "2023-02-09",
                periods=count,
                freq="5min",
                tz="UTC"
            ),
            "lat": rng.uniform(
                10.0,
                13.0,
                count
            ),
            "lon": rng.uniform(
                74.0,
                77.0,
                count
            ),
            "speed": rng.normal(
                11.0,
                2.0,
                count
            ),
            "absolute_speed_change": rng.uniform(
                0.0,
                3.0,
                count
            ),
            "course_change": rng.uniform(
                0.0,
                20.0,
                count
            ),
            "distance_from_previous_km": rng.uniform(
                0.1,
                3.0,
                count
            ),
            "time_gap_minutes": rng.uniform(
                1.0,
                10.0,
                count
            ),
            "movement_rate_kmh": rng.uniform(
                5.0,
                35.0,
                count
            ),
            "heading_course_difference": rng.uniform(
                0.0,
                15.0,
                count
            )
        }
    )


def test_anomaly_pipeline_can_fit():
    dataframe = make_feature_data()

    pipeline = (
        anomaly_detector.build_anomaly_pipeline()
    )

    pipeline.fit(
        dataframe[
            anomaly_detector.ANOMALY_FEATURES
        ]
    )

    predictions = pipeline.predict(
        dataframe[
            anomaly_detector.ANOMALY_FEATURES
        ]
    )

    assert len(predictions) == len(dataframe)

    assert set(
        np.unique(predictions)
    ).issubset({-1, 1})


def test_anomaly_pipeline_scores_are_finite():
    dataframe = make_feature_data()

    pipeline = (
        anomaly_detector.build_anomaly_pipeline()
    )

    features = dataframe[
        anomaly_detector.ANOMALY_FEATURES
    ]

    pipeline.fit(features)

    scores = pipeline.decision_function(
        features
    )

    assert np.isfinite(scores).all()


def test_anomaly_pipeline_handles_missing_features():
    dataframe = make_feature_data()

    features = dataframe[
        anomaly_detector.ANOMALY_FEATURES
    ].copy()

    features.loc[
        0,
        "speed"
    ] = np.nan

    pipeline = (
        anomaly_detector.build_anomaly_pipeline()
    )

    pipeline.fit(features)

    predictions = pipeline.predict(features)

    assert len(predictions) == len(features)


def test_anomaly_training_creates_outputs(
    monkeypatch,
    tmp_path
):
    dataframe = make_feature_data()

    model_path = (
        tmp_path / "anomaly_model.joblib"
    )

    results_path = (
        tmp_path / "anomaly_results.csv"
    )

    monkeypatch.setattr(
        anomaly_detector,
        "engineer_anomaly_features",
        lambda: dataframe.copy()
    )

    monkeypatch.setattr(
        anomaly_detector,
        "MODEL_PATH",
        model_path
    )

    monkeypatch.setattr(
        anomaly_detector,
        "ANOMALY_RESULTS_PATH",
        results_path
    )

    result = (
        anomaly_detector.train_anomaly_model()
    )

    assert model_path.exists()
    assert results_path.exists()

    assert result["total_records"] == 120

    assert (
        result["normal_records"]
        + result["anomaly_records"]
        == 120
    )

    saved = pd.read_csv(results_path)

    assert len(saved) == 120

    assert "anomaly_score" in saved.columns
    assert "anomaly_label" in saved.columns
    assert "is_anomaly" in saved.columns


def test_anomaly_results_can_be_loaded(
    monkeypatch,
    tmp_path
):
    dataframe = make_feature_data()

    dataframe["anomaly_label"] = 1
    dataframe["is_anomaly"] = False
    dataframe["anomaly_score"] = -0.1

    results_path = (
        tmp_path / "anomaly_results.csv"
    )

    dataframe.to_csv(
        results_path,
        index=False
    )

    monkeypatch.setattr(
        anomaly_detector,
        "ANOMALY_RESULTS_PATH",
        results_path
    )

    result = (
        anomaly_detector.load_anomaly_results()
    )

    assert len(result) == 120

    assert pd.api.types.is_datetime64_any_dtype(
        result["t"]
    )


def test_missing_anomaly_results_raise_error(
    monkeypatch,
    tmp_path
):
    monkeypatch.setattr(
        anomaly_detector,
        "ANOMALY_RESULTS_PATH",
        tmp_path / "missing.csv"
    )

    with pytest.raises(FileNotFoundError):
        anomaly_detector.load_anomaly_results()
