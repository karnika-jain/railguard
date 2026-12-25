"""
RAILGUARD 2.0 - FastAPI Anomaly Detection Microservice
Provides Isolation Forest anomaly detection, statistical deviation analysis,
model health checks, evaluation metrics, and synthetic retraining.
"""

from __future__ import annotations

import os
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from train_model import (
    FEATURE_COLUMNS,
    FEATURE_LABELS,
    MODEL_PATH,
    train_and_save_model,
)

app = FastAPI(
    title="RAILGUARD 2.0 ML Anomaly Detection Service",
    description=(
        "Synthetic Isolation Forest anomaly detection microservice for railway infrastructure "
        "monitoring. Scores are demonstration indicators, not calibrated probabilities."
    ),
    version="2.0.0",
)

_cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_bundle: Optional[Dict[str, Any]] = None


def get_bundle() -> Dict[str, Any]:
    global _bundle
    if _bundle is None:
        if MODEL_PATH.exists():
            _bundle = joblib.load(MODEL_PATH)
        else:
            _bundle = train_and_save_model()
    return _bundle


class SensorPayload(BaseModel):
    assetId: Optional[str] = None
    trackTemperature: float = Field(..., description="Track temperature in °C")
    vibration: float = Field(..., description="Vibration in mm/s")
    alignmentDeviation: float = Field(..., description="Track alignment deviation in mm")
    trackConditionIndex: float = Field(..., description="Track condition score 0-100")
    obstructionDetected: float = Field(0.0, description="0 or 1 obstruction flag")
    signalStatusScore: float = Field(..., description="Signal health score 0-100")
    rainfall: float = Field(..., description="Rainfall in mm/hr")
    humidity: float = Field(..., description="Humidity %")
    windSpeed: float = Field(..., description="Wind speed in km/h")
    infrastructureStress: float = Field(..., description="Structural stress 0-100")


class BatchPredictRequest(BaseModel):
    readings: List[SensorPayload]


class FeatureDeviation(BaseModel):
    feature: str
    label: str
    observedValue: float
    baselineMean: float
    baselineStd: float
    zScore: float
    direction: str


class PredictionResponse(BaseModel):
    assetId: Optional[str]
    classification: str
    isAnomalous: bool
    normalizedAnomalyScore: float
    rawDecisionScore: float
    contributingDeviations: List[FeatureDeviation]
    recommendedInspectionCategory: str
    modelStatus: str
    modelVersion: str
    disclaimer: str


def _payload_to_row(payload: SensorPayload) -> Dict[str, float]:
    return {
        "track_temperature": float(payload.trackTemperature),
        "vibration": float(payload.vibration),
        "alignment_deviation": float(payload.alignmentDeviation),
        "track_condition_index": float(payload.trackConditionIndex),
        "obstruction_detected": float(1.0 if payload.obstructionDetected >= 0.5 else 0.0),
        "signal_status_score": float(payload.signalStatusScore),
        "rainfall": float(payload.rainfall),
        "humidity": float(payload.humidity),
        "wind_speed": float(payload.windSpeed),
        "infrastructure_stress": float(payload.infrastructureStress),
    }


def _map_inspection_category(top_deviations: List[FeatureDeviation], is_anomalous: bool) -> str:
    if not is_anomalous or not top_deviations:
        return "ROUTINE_MONITORING"
    top_feature = top_deviations[0].feature
    mapping = {
        "track_temperature": "THERMAL_EXPANSION_INSPECTION",
        "vibration": "STRUCTURAL_VIBRATION_AUDIT",
        "alignment_deviation": "TRACK_GEOMETRY_REALIGNMENT",
        "track_condition_index": "TRACK_BED_REHABILITATION",
        "obstruction_detected": "IMMEDIATE_OBSTRUCTION_CLEARANCE",
        "signal_status_score": "SIGNAL_INTERLOCK_DIAGNOSTICS",
        "rainfall": "WEATHER_DRAINAGE_INSPECTION",
        "humidity": "WEATHER_CORROSION_CHECK",
        "wind_speed": "OVERHEAD_AND_CORRIDOR_WIND_CHECK",
        "infrastructure_stress": "STRUCTURAL_LOAD_ASSESSMENT",
    }
    return mapping.get(top_feature, "PREVENTIVE_FIELD_INSPECTION")


def _score_reading(payload: SensorPayload, bundle: Dict[str, Any]) -> PredictionResponse:
    row = _payload_to_row(payload)
    df = pd.DataFrame([row], columns=FEATURE_COLUMNS)

    scaler = bundle["scaler"]
    model = bundle["model"]
    stats = bundle["feature_stats"]
    bounds = bundle["score_bounds"]

    scaled = scaler.transform(df)
    raw_decision = float(model.decision_function(scaled)[0])
    raw_pred = int(model.predict(scaled)[0])

    # Normalize decision_function (higher = more normal, negative = more anomalous)
    # onto a 0-100 demonstration anomaly scale where 100 = strongly anomalous.
    span = max(bounds["max"] - bounds["min"], 1e-4)
    normalized = ((bounds["max"] - raw_decision) / span) * 100.0
    normalized = float(np.clip(normalized, 0.0, 100.0))

    # Statistical z-score deviations relative to normal training baseline
    deviations: List[FeatureDeviation] = []
    for col in FEATURE_COLUMNS:
        obs = row[col]
        st = stats[col]
        if col == "obstruction_detected":
            z = 6.5 if obs >= 0.5 else 0.0
        else:
            z = (obs - st["mean"]) / max(st["std"], 1e-3)
        direction = "HIGH" if z > 0.5 else ("LOW" if z < -0.5 else "NORMAL")
        deviations.append(
            FeatureDeviation(
                feature=col,
                label=FEATURE_LABELS.get(col, col),
                observedValue=round(obs, 3),
                baselineMean=round(st["mean"], 3),
                baselineStd=round(st["std"], 3),
                zScore=round(abs(float(z)), 2),
                direction=direction,
            )
        )

    deviations.sort(key=lambda d: d.zScore, reverse=True)
    significant = [d for d in deviations if d.zScore >= 1.5][:4]
    if not significant:
        significant = deviations[:3]

    is_anomalous = raw_pred == -1 or normalized >= 62.0
    classification = "ANOMALOUS" if is_anomalous else "NORMAL"
    category = _map_inspection_category(significant, is_anomalous)

    return PredictionResponse(
        assetId=payload.assetId,
        classification=classification,
        isAnomalous=is_anomalous,
        normalizedAnomalyScore=round(normalized, 2),
        rawDecisionScore=round(raw_decision, 4),
        contributingDeviations=significant,
        recommendedInspectionCategory=category,
        modelStatus="ONLINE",
        modelVersion=bundle["model_version"],
        disclaimer=(
            "Demonstration-only Isolation Forest anomaly score; not a calibrated probability "
            "or certified railway safety guarantee."
        ),
    )


@app.on_event("startup")
def startup_load() -> None:
    get_bundle()


@app.get("/health")
def health() -> Dict[str, Any]:
    bundle = get_bundle()
    return {
        "status": "UP",
        "service": "RAILGUARD ML Anomaly Detection",
        "algorithm": "Isolation Forest (scikit-learn)",
        "modelVersion": bundle["model_version"],
        "trainedAt": bundle["trained_at"],
        "trainingSamples": bundle["training_samples"],
        "features": bundle["feature_columns"],
        "evaluation": bundle["evaluation"],
    }


@app.get("/metrics")
def metrics() -> Dict[str, Any]:
    bundle = get_bundle()
    return {
        "modelVersion": bundle["model_version"],
        "trainedAt": bundle["trained_at"],
        "trainingSamples": bundle["training_samples"],
        "featureStats": bundle["feature_stats"],
        "evaluation": bundle["evaluation"],
    }


@app.post("/predict", response_model=PredictionResponse)
def predict(payload: SensorPayload) -> PredictionResponse:
    try:
        bundle = get_bundle()
        return _score_reading(payload, bundle)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Prediction error: {exc}") from exc


@app.post("/predict/batch")
def predict_batch(req: BatchPredictRequest) -> Dict[str, Any]:
    bundle = get_bundle()
    results = [_score_reading(item, bundle).model_dump() for item in req.readings]
    return {"count": len(results), "predictions": results}


@app.post("/retrain")
def retrain() -> Dict[str, Any]:
    global _bundle
    _bundle = train_and_save_model()
    return {
        "status": "RETRAINED",
        "modelVersion": _bundle["model_version"],
        "trainedAt": _bundle["trained_at"],
        "evaluation": _bundle["evaluation"],
    }
