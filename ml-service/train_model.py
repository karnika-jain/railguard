"""
RAILGUARD 2.0 - Synthetic Railway Sensor Dataset Generator & Isolation Forest Trainer
Note: All datasets, thresholds, and anomaly scores are synthetic/demonstration-only.
They do not represent validated railway engineering standards or calibrated probabilities.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS: List[str] = [
    "track_temperature",
    "vibration",
    "alignment_deviation",
    "track_condition_index",
    "obstruction_detected",
    "signal_status_score",
    "rainfall",
    "humidity",
    "wind_speed",
    "infrastructure_stress",
]

FEATURE_LABELS: Dict[str, str] = {
    "track_temperature": "Track Temperature (°C)",
    "vibration": "Vibration (mm/s)",
    "alignment_deviation": "Alignment Deviation (mm)",
    "track_condition_index": "Track Condition Index (0-100)",
    "obstruction_detected": "Obstruction Indicator (0/1)",
    "signal_status_score": "Signal Integrity Score (0-100)",
    "rainfall": "Rainfall (mm/hr)",
    "humidity": "Humidity (%)",
    "wind_speed": "Wind Speed (km/h)",
    "infrastructure_stress": "Infrastructure Stress Index (0-100)",
}

BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "railguard_iforest.joblib"
METADATA_PATH = ARTIFACTS_DIR / "model_metadata.json"


def generate_normal_samples(n: int, rng: np.random.Generator) -> pd.DataFrame:
    """Generate realistic normal railway infrastructure sensor telemetry."""
    track_temp = rng.normal(loc=28.0, scale=5.5, size=n).clip(10.0, 42.0)
    vibration = rng.normal(loc=2.1, scale=0.65, size=n).clip(0.3, 4.2)
    alignment = np.abs(rng.normal(loc=1.1, scale=0.55, size=n)).clip(0.1, 2.8)
    track_cond = rng.normal(loc=88.0, scale=4.5, size=n).clip(72.0, 99.0)
    obstruction = np.zeros(n, dtype=float)
    signal_score = rng.normal(loc=96.0, scale=2.5, size=n).clip(85.0, 100.0)
    rainfall = rng.exponential(scale=2.2, size=n).clip(0.0, 14.0)
    humidity = rng.normal(loc=56.0, scale=11.0, size=n).clip(25.0, 82.0)
    wind_speed = rng.normal(loc=16.0, scale=6.0, size=n).clip(2.0, 36.0)
    infra_stress = (
        18.0
        + 0.35 * np.maximum(0.0, track_temp - 25.0)
        + 3.2 * vibration
        + 2.8 * alignment
        + rng.normal(0.0, 3.0, size=n)
    ).clip(8.0, 42.0)

    return pd.DataFrame(
        {
            "track_temperature": track_temp,
            "vibration": vibration,
            "alignment_deviation": alignment,
            "track_condition_index": track_cond,
            "obstruction_detected": obstruction,
            "signal_status_score": signal_score,
            "rainfall": rainfall,
            "humidity": humidity,
            "wind_speed": wind_speed,
            "infrastructure_stress": infra_stress,
        }
    )


def generate_anomalous_scenarios(rng: np.random.Generator) -> Tuple[pd.DataFrame, List[str]]:
    """Generate labelled synthetic anomalous scenarios covering 8 railway hazard modes."""
    scenarios: List[Tuple[str, pd.DataFrame]] = []
    per_mode = 40

    # 1. Excessive track temperature (thermal buckling risk)
    df = generate_normal_samples(per_mode, rng)
    df["track_temperature"] = rng.uniform(49.0, 68.0, size=per_mode)
    df["alignment_deviation"] = rng.uniform(3.2, 6.8, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(62.0, 92.0, size=per_mode)
    scenarios.append(("EXCESSIVE_TRACK_TEMP", df))

    # 2. Abnormal vibration (rolling stock / sleeper looseness)
    df = generate_normal_samples(per_mode, rng)
    df["vibration"] = rng.uniform(6.8, 14.5, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(58.0, 88.0, size=per_mode)
    scenarios.append(("ABNORMAL_VIBRATION", df))

    # 3. Track condition deterioration
    df = generate_normal_samples(per_mode, rng)
    df["track_condition_index"] = rng.uniform(22.0, 54.0, size=per_mode)
    df["alignment_deviation"] = rng.uniform(5.2, 11.5, size=per_mode)
    df["vibration"] = rng.uniform(5.2, 9.8, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(64.0, 94.0, size=per_mode)
    scenarios.append(("TRACK_DETERIORATION", df))

    # 4. Track obstruction
    df = generate_normal_samples(per_mode, rng)
    df["obstruction_detected"] = 1.0
    df["vibration"] = rng.uniform(4.5, 9.0, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(55.0, 85.0, size=per_mode)
    scenarios.append(("TRACK_OBSTRUCTION", df))

    # 5. Signal malfunction
    df = generate_normal_samples(per_mode, rng)
    df["signal_status_score"] = rng.uniform(10.0, 48.0, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(48.0, 75.0, size=per_mode)
    scenarios.append(("SIGNAL_MALFUNCTION", df))

    # 6. Heavy rainfall and adverse weather
    df = generate_normal_samples(per_mode, rng)
    df["rainfall"] = rng.uniform(42.0, 110.0, size=per_mode)
    df["humidity"] = rng.uniform(86.0, 99.0, size=per_mode)
    df["wind_speed"] = rng.uniform(58.0, 105.0, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(56.0, 86.0, size=per_mode)
    scenarios.append(("HEAVY_RAINFALL", df))

    # 7. Bridge infrastructure stress
    df = generate_normal_samples(per_mode, rng)
    df["vibration"] = rng.uniform(6.0, 12.0, size=per_mode)
    df["alignment_deviation"] = rng.uniform(4.5, 9.2, size=per_mode)
    df["infrastructure_stress"] = rng.uniform(74.0, 98.0, size=per_mode)
    scenarios.append(("BRIDGE_STRESS", df))

    combined_frames = []
    labels: List[str] = []
    for name, frame in scenarios:
        combined_frames.append(frame)
        labels.extend([name] * len(frame))

    return pd.concat(combined_frames, ignore_index=True), labels


def train_and_save_model(seed: int = 42) -> Dict:
    """Train Isolation Forest on synthetic dataset, evaluate on test scenarios, and save via Joblib."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(seed)

    # Training set: predominantly normal telemetry with small synthetic contamination
    train_normal = generate_normal_samples(2400, rng)
    train_anom_noise, _ = generate_anomalous_scenarios(rng)
    train_anom_sample = train_anom_noise.sample(n=120, random_state=seed)
    X_train_df = pd.concat([train_normal, train_anom_sample], ignore_index=True)

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_df[FEATURE_COLUMNS])

    model = IsolationForest(
        n_estimators=200,
        max_samples="auto",
        contamination=0.05,
        random_state=seed,
        n_jobs=-1,
    )
    model.fit(X_train_scaled)

    # Compute decision function bounds on training data for stable 0-100 normalization
    train_scores = model.decision_function(X_train_scaled)
    score_min = float(np.percentile(train_scores, 1))
    score_max = float(np.percentile(train_scores, 99))

    # Baseline stats from pure normal data for transparent z-score deviation explanation
    feature_stats: Dict[str, Dict[str, float]] = {}
    for col in FEATURE_COLUMNS:
        series = train_normal[col]
        q25 = float(series.quantile(0.25))
        q75 = float(series.quantile(0.75))
        feature_stats[col] = {
            "mean": float(series.mean()),
            "std": float(max(series.std(), 1e-3)),
            "median": float(series.median()),
            "iqr": float(max(q75 - q25, 1e-3)),
            "min": float(series.min()),
            "max": float(series.max()),
        }

    # Evaluation on independent labelled synthetic test set
    test_normal = generate_normal_samples(400, rng)
    test_anom, scenario_names = generate_anomalous_scenarios(rng)

    X_test_df = pd.concat([test_normal, test_anom], ignore_index=True)
    y_true = np.array([0] * len(test_normal) + [1] * len(test_anom))
    scenario_all = ["NORMAL"] * len(test_normal) + scenario_names

    X_test_scaled = scaler.transform(X_test_df[FEATURE_COLUMNS])
    raw_preds = model.predict(X_test_scaled)  # 1 = normal, -1 = anomaly
    y_pred = np.where(raw_preds == -1, 1, 0)

    cm = confusion_matrix(y_true, y_pred).tolist()
    per_scenario_detection: Dict[str, float] = {}
    scenario_series = pd.Series(scenario_all)
    for sc in scenario_series.unique():
        mask = (scenario_series == sc).to_numpy()
        if sc == "NORMAL":
            per_scenario_detection[sc] = round(float(np.mean(y_pred[mask] == 0)) * 100.0, 2)
        else:
            per_scenario_detection[sc] = round(float(np.mean(y_pred[mask] == 1)) * 100.0, 2)

    evaluation = {
        "testSamples": int(len(y_true)),
        "normalTestSamples": int(len(test_normal)),
        "anomalousTestSamples": int(len(test_anom)),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1Score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "confusionMatrix": cm,
        "scenarioDetectionRatesPercent": per_scenario_detection,
        "disclaimer": (
            "Metrics are computed on synthetic test scenarios for academic demonstration only. "
            "Anomaly scores are uncalibrated Isolation Forest scores, not real-world probabilities."
        ),
    }

    trained_at = datetime.now(timezone.utc).isoformat()
    bundle = {
        "model": model,
        "scaler": scaler,
        "feature_columns": FEATURE_COLUMNS,
        "feature_labels": FEATURE_LABELS,
        "feature_stats": feature_stats,
        "score_bounds": {"min": score_min, "max": score_max},
        "trained_at": trained_at,
        "model_version": "IsolationForest-v2.0-Synthetic",
        "training_samples": int(len(X_train_df)),
        "evaluation": evaluation,
    }
    joblib.dump(bundle, MODEL_PATH)

    metadata = {
        "modelVersion": bundle["model_version"],
        "trainedAt": trained_at,
        "trainingSamples": bundle["training_samples"],
        "features": FEATURE_COLUMNS,
        "featureStats": feature_stats,
        "scoreBounds": bundle["score_bounds"],
        "evaluation": evaluation,
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return bundle


if __name__ == "__main__":
    result = train_and_save_model()
    print("Model trained successfully:", result["model_version"])
    print("Evaluation:", json.dumps(result["evaluation"], indent=2))
