"""
FINQUEST ML Service — FastAPI
Serves predictions from trained Scikit-learn model.

Start: uvicorn serve:app --host 0.0.0.0 --port 8000
Internal only — do NOT expose publicly.
"""
from __future__ import annotations

import os
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from zoneinfo import ZoneInfo

import joblib
import numpy as np
import pandas as pd
import yaml
from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from dotenv import dotenv_values

import features
from db_config import DEFAULT_DOTENV_PATH, DatabaseConfigurationError, get_database_url

# ── Logging ─────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("finquest.ml")

# ── Load config ──────────────────────────────────────────────────
CONFIG_PATH = Path(__file__).parent / "config.yaml"
with open(CONFIG_PATH) as f:
    CONFIG = yaml.safe_load(f)

MODEL_DIR   = Path(__file__).resolve().parent / CONFIG["output"]["model_dir"]
# Environment wins; otherwise use the same backend/.env the Node backend reads.
MODEL_TOKEN = os.environ.get("ML_SERVICE_TOKEN") or dotenv_values(
    DEFAULT_DOTENV_PATH, interpolate=False).get("ML_SERVICE_TOKEN")

# ── Load model artifacts ─────────────────────────────────────────
ARTIFACTS: dict = {}

def load_artifacts():
    global ARTIFACTS
    version = CONFIG["output"]["model_version"]
    model_path = MODEL_DIR / f"model_{version}.joblib"
    meta_path  = MODEL_DIR / f"meta_{version}.json"

    if not model_path.exists():
        log.warning(f"No model found at {model_path}. /predict will return SERVICE_UNAVAILABLE.")
        return False

    ARTIFACTS["model"]   = joblib.load(model_path)
    ARTIFACTS["version"] = version

    if meta_path.exists():
        with open(meta_path) as f:
            ARTIFACTS["meta"] = json.load(f)
    else:
        ARTIFACTS["meta"] = {}

    expected_features = ARTIFACTS["meta"].get("feature_list")
    if not expected_features:
        raise RuntimeError("Model metadata is missing feature_list; refusing unsafe inference")
    model_features = getattr(ARTIFACTS["model"], "feature_names_in_", None)
    if model_features is not None and list(model_features) != expected_features:
        raise RuntimeError("Model and metadata feature order do not match")
    if ARTIFACTS["meta"].get("model_version", version) != version:
        raise RuntimeError("Model version does not match its metadata")

    log.info(f"Model loaded: version={version}")
    return True

MODEL_LOADED = load_artifacts()

# ── App ──────────────────────────────────────────────────────────
app = FastAPI(
    title="FINQUEST ML Service",
    description="Educational movement classifier. NOT investment advice.",
    version="1.0.0",
    docs_url="/docs" if os.environ.get("ML_DOCS_ENABLED") == "true" else None,
)

# ── Auth dependency ──────────────────────────────────────────────
def verify_token(x_service_token: Optional[str] = Header(None)):
    if not MODEL_TOKEN:
        raise HTTPException(status_code=503, detail="ML_SERVICE_TOKEN is not configured")
    if x_service_token != MODEL_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid service token")

# ── Feature engineering (shared with train.py) ───────────────────
def compute_features(df: pd.DataFrame) -> pd.DataFrame:
    return features.compute_features(df, CONFIG["features"])


def band_pct(last_row: pd.Series, label_config: dict) -> Optional[float]:
    """Size of move (in %) the model treats as UP or DOWN for this stock today."""
    if label_config.get("method", "fixed") == "volatility":
        band = features.movement_threshold(
            last_row["volatility_20"], label_config["horizon_days"], label_config["volatility_multiplier"])
    else:
        band = label_config.get("up_threshold")
    return None if band is None or not np.isfinite(band) else round(float(band) * 100, 2)


def confidence_level(confidence: Optional[float], meta: dict) -> Optional[str]:
    """HIGH if the score reaches the cut-off that training set on validation data."""
    cutoff = (meta.get("confidence_tiers") or {}).get("high_threshold")
    if confidence is None or cutoff is None:
        return None
    return "HIGH" if confidence >= cutoff else "LOW"


def build_insights(row: pd.Series, probabilities: dict, band: Optional[float], horizon: int) -> list[str]:
    """Plain-language reading of the indicators. Describes the past; gives no advice."""
    notes = []
    rsi = row["rsi"]
    if rsi >= 70:
        notes.append(f"RSI is {rsi:.0f}: the recent rise has been strong (commonly called overbought).")
    elif rsi <= 30:
        notes.append(f"RSI is {rsi:.0f}: the recent fall has been strong (commonly called oversold).")
    else:
        notes.append(f"RSI is {rsi:.0f}: momentum is in the normal 30-70 range.")
    side = "above" if row["macd_hist"] > 0 else "below"
    notes.append(f"MACD is {side} its signal line: short-term momentum is {'improving' if side == 'above' else 'weakening'}.")
    if "ma_50_ratio" in row and np.isfinite(row["ma_50_ratio"]):
        gap = (row["ma_50_ratio"] - 1) * 100
        notes.append(f"Price is {abs(gap):.1f}% {'above' if gap >= 0 else 'below'} its 50-day average.")
    if np.isfinite(row["volatility_ratio"]):
        ratio = row["volatility_ratio"]
        level = "higher than" if ratio > 1.2 else "lower than" if ratio < 0.8 else "similar to"
        notes.append(f"Recent price swings are {level} their 60-day norm.")
    if band is not None:
        notes.append(f"For this stock, a move of more than {band:.1f}% in {horizon} sessions counts as UP or DOWN.")
    ranked = sorted(probabilities.values(), reverse=True)
    if len(ranked) >= 2 and ranked[0] - ranked[1] < 0.05:
        notes.append("The top two outcomes are almost equally likely, so this is a very weak signal.")
    return notes

# ── Schemas ──────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    symbol: str = Field(min_length=1, max_length=20, pattern=r"^[A-Za-z0-9.\-]+$")

class PredictResponse(BaseModel):
    symbol: str
    prediction: str           # UP | DOWN | SIDEWAYS
    probabilities: dict       # {UP: float, DOWN: float, SIDEWAYS: float}
    confidence: Optional[float]
    calibrated: bool
    model_version: str
    data_source: str
    last_data_date: Optional[str]
    horizon_days: int
    key_indicators: dict
    confidence_level: Optional[str] = None  # HIGH | LOW; None if the model has no cut-off
    move_threshold_pct: Optional[float] = None  # move that counts as UP/DOWN
    insights: list[str] = []
    predicted_at: str
    disclaimer: str

# ── Endpoints ────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {
        "status": "ok" if MODEL_LOADED else "degraded",
        "model_loaded": MODEL_LOADED,
        "model_version": ARTIFACTS.get("version"),
        "ts": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/model/info", dependencies=[Depends(verify_token)])
def model_info():
    if not MODEL_LOADED:
        raise HTTPException(503, "Model not loaded. Run python train.py --config config.yaml")
    return {
        "model_version": ARTIFACTS.get("version"),
        "meta": ARTIFACTS.get("meta", {}),
        "disclaimer": (
            "Educational classification only. Not investment advice. "
            "Model accuracy is limited and does not predict future prices."
        ),
    }


@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(verify_token)])
def predict(req: PredictRequest):
    if not MODEL_LOADED:
        raise HTTPException(503, "Model not loaded. Run python train.py --config config.yaml first.")

    model      = ARTIFACTS["model"]
    meta       = ARTIFACTS.get("meta", {})
    version    = ARTIFACTS.get("version", "unknown")
    feature_list = meta.get("feature_list", [])
    label_config = {**CONFIG["labels"], **(meta.get("label_config") or {})}
    if meta.get("label_config") and "method" not in meta["label_config"]:
        label_config["method"] = "fixed"  # v1 metadata predates labels.method

    # ── Load price data from DB ──────────────────────────────────
    # Serve only approved real Yahoo Finance history.
    symbol_ns = req.symbol.upper().replace(".NS", "")
    supported_symbols = {str(symbol).upper().removesuffix(".NS") for symbol in CONFIG.get("symbols", [])}
    if supported_symbols and symbol_ns not in supported_symbols:
        raise HTTPException(422, f"Unsupported symbol: {symbol_ns}")

    if CONFIG.get("serving", {}).get("data_source", "db") != "db":
        raise HTTPException(503, "Serving is configured for a non-database source")
    try:
        db_url = get_database_url()
    except DatabaseConfigurationError as exc:
        raise HTTPException(503, str(exc)) from exc
    serving_cfg = CONFIG.get("serving", {})
    approved_source = serving_cfg.get("approved_data_source", "YFINANCE_NS")
    if approved_source != "YFINANCE_NS":
        raise HTTPException(503, "Serving is configured with an unsupported data source")
    adjustment = CONFIG.get("data", {}).get("adjustment", "auto")
    adjustment = "auto" if adjustment is True else "raw" if adjustment is False else str(adjustment).lower()
    if adjustment not in {"auto", "raw"}:
        raise HTTPException(503, "Configured price adjustment mode is invalid")
    try:
        import psycopg2
        with psycopg2.connect(db_url) as conn:
            df = pd.read_sql(
                "SELECT trade_date AS \"Date\", open AS \"Open\", high AS \"High\", "
                "low AS \"Low\", close AS \"Close\", volume AS \"Volume\", data_source, price_adjustment "
                "FROM historical_prices WHERE symbol=%s AND data_source=%s AND price_adjustment=%s ORDER BY trade_date",
                conn, params=(symbol_ns, approved_source, adjustment)
            )
        if "data_source" not in df.columns:
            raise ValueError("Historical price query did not return data_source")
        sources = sorted({str(source) for source in df["data_source"].dropna()})
        if not sources or sources != [approved_source] or len(df) == 0:
            raise HTTPException(503, "No approved Yahoo Finance price data is available")
        if "price_adjustment" not in df.columns or set(df["price_adjustment"].dropna().astype(str)) != {adjustment}:
            raise HTTPException(503, "Yahoo Finance price adjustment provenance is missing or inconsistent")
        df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
        latest_data_date = df["Date"].max()
        if pd.isna(latest_data_date):
            raise HTTPException(503, "Yahoo Finance price dates are unavailable")
        latest_date = latest_data_date.date()
        today_nse = datetime.now(ZoneInfo("Asia/Kolkata")).date()
        max_age_days = int(serving_cfg.get("max_data_age_days", 7))
        if max_age_days < 0:
            raise HTTPException(503, "Configured data freshness limit is invalid")
        if latest_date > today_nse or (today_nse - latest_date).days > max_age_days:
            raise HTTPException(503, "Approved Yahoo Finance price data is stale")
        db_data_source = approved_source
    except HTTPException:
        raise
    except Exception as e:
        log.warning("DB load failed for %s (%s)", symbol_ns, type(e).__name__)
        raise HTTPException(503, "Historical approved Yahoo Finance price data is unavailable") from e

    required_columns = ["Date", "Open", "High", "Low", "Close", "Volume"]
    missing_columns = [column for column in required_columns if column not in df.columns]
    if missing_columns:
        raise HTTPException(422, f"Historical data is missing columns: {missing_columns}")
    df = df.replace([np.inf, -np.inf], np.nan).dropna(subset=required_columns)
    df = df[(df["Close"] > 0) & (df["Volume"] >= 0)]
    if df.empty or len(df) < 60:
        raise HTTPException(422, f"Not enough price data for {symbol_ns} (need ≥60 rows).")

    df_feat   = compute_features(df)
    valid_rows = df_feat.dropna(subset=["rsi"])
    if valid_rows.empty:
        raise HTTPException(422, "Price history is insufficient to calculate features")
    last_row  = valid_rows.iloc[-1]
    last_date = str(df["Date"].iloc[-1].date()) if "Date" in df.columns else None

    # Build feature vector
    if not feature_list:
        raise HTTPException(503, "Model metadata has no feature list")
    missing = [name for name in feature_list if name not in df_feat.columns]
    if missing:
        raise HTTPException(503, f"Feature mismatch: missing {missing}")
    X = pd.DataFrame([last_row[feature_list]], columns=feature_list).astype(float)
    incomplete = [name for name in feature_list if pd.isna(X[name].iloc[0])]
    if incomplete:
        raise HTTPException(422, f"Not enough price history for {symbol_ns} to calculate: {incomplete}")
    X = X.replace([np.inf, -np.inf], 0)

    # Predict
    class_names = model.classes_
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(X)[0]
        pred  = class_names[np.argmax(probs)]
        prob_dict = {label: round(float(probs[list(class_names).index(label)]), 4)
                     if label in class_names else 0.0 for label in ("UP", "DOWN", "SIDEWAYS")}
        calibrated = meta.get("calibrated", False)
        confidence = round(float(np.max(probs)), 4)
    else:
        pred      = model.predict(X)[0]
        prob_dict = {}
        calibrated = False
        confidence = None

    indicators = {
        "rsi":          round(float(last_row.get("rsi", 0)), 2),
        "macd":         round(float(last_row.get("macd", 0)), 4),
        "macd_signal":  round(float(last_row.get("macd_signal", 0)), 4),
        "daily_return": round(float(last_row.get("daily_return", 0)) * 100, 3),
        "volatility":   round(float(last_row.get("volatility", 0)) * 100, 3),
    }

    horizon = int(label_config["horizon_days"])
    band = band_pct(last_row, label_config)

    return PredictResponse(
        symbol        = symbol_ns,
        prediction    = str(pred),
        probabilities = prob_dict,
        confidence    = confidence,
        calibrated    = calibrated,
        model_version = version,
        data_source   = db_data_source,
        last_data_date = last_date,
        horizon_days  = horizon,
        key_indicators = indicators,
        confidence_level = confidence_level(confidence, meta),
        move_threshold_pct = band,
        insights = build_insights(last_row, prob_dict, band, horizon),
        predicted_at  = datetime.now(timezone.utc).isoformat(),
        disclaimer    = (
            "EDUCATIONAL ONLY. This is a classification experiment, not price prediction. "
            "Past patterns do not guarantee future prices. Not investment advice."
        ),
    )


@app.post("/train")
def train_endpoint():
    raise HTTPException(
        403,
        "Training via API is disabled. Run: python train.py --config config.yaml"
    )
