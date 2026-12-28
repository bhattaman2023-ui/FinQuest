# FINQUEST ML — MODEL CARD

## Model: RandomForestLogisticEnsemble (Educational)
**Version:** v2
**Trained:** 2026-12-28T18:02:58.324663+00:00

---

## Purpose
Educational classification of near-future stock movement direction: UP / DOWN / SIDEWAYS.

**This is not investment advice. This model does not predict prices.**

---

## Data
- **Source:** YFINANCE_NS
- **Training period:** 2010-06-28 to 2024-12-18
- **Test period:** 2024-12-27 to 2026-12-17
- **Symbols:** RELIANCE.NS, TCS.NS, INFY.NS, HDFCBANK.NS, ICICIBANK.NS, ITC.NS, SBIN.NS, LT.NS

> ⚠️ If data_source is SYNTHETIC_SAMPLE, all results are illustrative only and do not reflect real market behaviour.

---

## Label Definition
Threshold = 0.4 x the stock's 20-day daily volatility x sqrt(5).

- **UP:** forward 5-day return above +threshold
- **DOWN:** forward 5-day return below -threshold
- **SIDEWAYS:** otherwise

---

## Features
- daily_return
- rsi
- macd_pct
- macd_hist_pct
- volatility
- volatility_20
- volatility_60
- volatility_ratio
- return_5
- return_10
- return_20
- return_60
- atr_pct
- bollinger
- stochastic
- volume_ratio
- high_120_ratio
- ma_5_ratio
- ma_10_ratio
- ma_20_ratio
- ma_50_ratio

---

## Results
| Metric | Value |
|--------|-------|
| Test accuracy | 0.3686 |
| Baseline accuracy (majority class) | 0.3216 |
| Beats baseline accuracy | ✅ Yes |
| Balanced accuracy (random guess = 0.3333) | 0.3717 |
| Macro F1 | 0.3471 |
| Baseline macro F1 | 0.1622 |
| UP-vs-DOWN AUC (coin toss = 0.5) | 0.4773 |
| Predicted share DOWN / SIDEWAYS / UP | 15% / 28% / 57% |

**Classification Report:**
```
              precision    recall  f1-score   support

        DOWN       0.33      0.15      0.21      1308
    SIDEWAYS       0.45      0.36      0.40      1346
          UP       0.34      0.60      0.44      1258

    accuracy                           0.37      3912
   macro avg       0.37      0.37      0.35      3912
weighted avg       0.37      0.37      0.35      3912

```

**Walk-forward validation** (trained only on earlier data, scored on the year shown):

| Year | Accuracy | Majority baseline | Balanced accuracy | Macro F1 |
|---|---|---|---|---|
| 2021 | 0.3846 | 0.4032 | 0.3838 | 0.3799 |
| 2022 | 0.3634 | 0.3866 | 0.3643 | 0.3622 |
| 2023 | 0.4214 | 0.3985 | 0.4005 | 0.3982 |
| 2024 | 0.3929 | 0.3661 | 0.3903 | 0.3895 |

**Confidence levels** (HIGH = model score of at least 0.3958, set on validation):

| Period | Level | Share of predictions | Accuracy | Always most common class |
|---|---|---|---|---|
| validation | HIGH | 20.0% | 43.3% | 37.8% |
| validation | LOW | 80.0% | 38.0% | 39.1% |
| test | HIGH | 27.7% | 43.7% | 35.1% |
| test | LOW | 72.3% | 34.2% | 34.2% |

---

## Limitations
- Financial time series are non-stationary. Past patterns may not repeat.
- Synthetic data does not reflect actual NSE market dynamics.
- Five-day direction is close to random. Treat every prediction as a weak signal.
- Probabilities are model scores, not calibrated chances.
- Model accuracy is NOT a measure of trading profitability.
- Never use this model for real investment decisions.

---

## Reproducibility
```
python train.py --config config.yaml
```
Random seed: 42
