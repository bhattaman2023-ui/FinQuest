"""Feature engineering shared by train.py and serve.py.

One implementation is used in both places, so training and serving cannot drift.
Every feature at day t uses prices up to and including day t only.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd

# v1 features. MACD is in rupees here, so it is not comparable across stocks.
LEGACY_FEATURES = [
    "daily_return", "rsi", "macd", "macd_signal", "macd_hist", "volatility", "volume_change",
]
# v2 features. All are ratios or percentages, so a Rs 400 and a Rs 4,000 stock are comparable.
TECHNICAL_FEATURES = [
    "daily_return", "rsi", "macd_pct", "macd_hist_pct", "volatility", "volatility_20",
    "volatility_60", "volatility_ratio", "return_5", "return_10", "return_20", "return_60",
    "atr_pct", "bollinger", "stochastic", "volume_ratio", "high_120_ratio",
]


def feature_columns(cfg: dict, feature_set: str | None = None) -> list[str]:
    feature_set = feature_set or cfg.get("feature_set", "legacy")
    sets = {"legacy": LEGACY_FEATURES, "technical": TECHNICAL_FEATURES}
    if feature_set not in sets:
        raise ValueError(f"Unknown features.feature_set: {feature_set}")
    return sets[feature_set] + [f"ma_{w}_ratio" for w in cfg["moving_averages"]]


def compute_features(df: pd.DataFrame, cfg: dict) -> pd.DataFrame:
    """Add indicators to one stock's daily Date/Open/High/Low/Close/Volume rows."""
    df = df.copy().sort_values("Date").reset_index(drop=True)
    close, high, low, volume = df["Close"], df["High"], df["Low"], df["Volume"]
    df["daily_return"] = close.pct_change(fill_method=None)

    for w in cfg["moving_averages"]:
        df[f"ma_{w}"] = close.rolling(w).mean()
        df[f"ma_{w}_ratio"] = close / df[f"ma_{w}"]

    rsi_w = cfg["rsi_window"]
    delta = close.diff()
    gain = delta.clip(lower=0).rolling(rsi_w).mean()
    loss = (-delta.clip(upper=0)).rolling(rsi_w).mean()
    df["rsi"] = 100 - (100 / (1 + gain / loss.replace(0, np.nan)))
    df.loc[(loss == 0) & (gain > 0), "rsi"] = 100
    df.loc[(loss == 0) & (gain == 0), "rsi"] = 50

    ema_fast = close.ewm(span=cfg["macd_fast"], adjust=False).mean()
    ema_slow = close.ewm(span=cfg["macd_slow"], adjust=False).mean()
    df["macd"] = ema_fast - ema_slow
    df["macd_signal"] = df["macd"].ewm(span=cfg["macd_signal"], adjust=False).mean()
    df["macd_hist"] = df["macd"] - df["macd_signal"]
    df["macd_pct"] = df["macd"] / close
    df["macd_hist_pct"] = df["macd_hist"] / close

    df["volatility"] = df["daily_return"].rolling(cfg["volatility_window"]).std()
    df["volatility_20"] = df["daily_return"].rolling(20).std()
    df["volatility_60"] = df["daily_return"].rolling(60).std()
    df["volatility_ratio"] = df["volatility_20"] / df["volatility_60"]
    for w in (5, 10, 20, 60):
        df[f"return_{w}"] = close.pct_change(w, fill_method=None)

    previous = close.shift()
    true_range = pd.concat([high - low, (high - previous).abs(), (low - previous).abs()], axis=1).max(axis=1)
    df["atr_pct"] = (true_range / close).rolling(14).mean()
    df["bollinger"] = (close - close.rolling(20).mean()) / (2 * close.rolling(20).std())
    lowest = low.rolling(14).min()
    df["stochastic"] = (close - lowest) / (high.rolling(14).max() - lowest)

    df["volume_change"] = volume.pct_change(cfg["volume_change_window"], fill_method=None)
    df["volume_ratio"] = volume / volume.rolling(20).mean()
    df["high_120_ratio"] = close / high.rolling(120).max()
    return df


def movement_threshold(volatility_20, horizon: int, multiplier: float):
    """Move size that counts as UP/DOWN: a fraction of the stock's normal move over the horizon."""
    return multiplier * volatility_20 * math.sqrt(horizon)
