# FINQUEST

**Learn Finance. Experience Markets. Practise Investing.**

India's educational financial-literacy and stock-market simulation platform for beginners.

> ⚠️ This is a **simulation and education platform only**. All prices are SIMULATED or HISTORICAL. No real money is involved. This is not a SEBI-registered investment adviser.

---

## Quick Start

Setup has six steps. Commands are for Linux/macOS; Windows PowerShell differences are shown where they matter.

### What you need

- Node.js 20 or newer
- Python 3.11 or 3.12 (on Ubuntu/Debian also run `sudo apt install python3-venv`)
- PostgreSQL 15 or newer, or Docker to run it
- Internet access, to download prices from Yahoo Finance

### 1. Start PostgreSQL

With Docker:

```bash
docker run -d --name finquest-db -e POSTGRES_PASSWORD=finquest -e POSTGRES_DB=finquest -p 5432:5432 postgres:16-alpine
```

Or, with PostgreSQL already installed: `createdb finquest`.

> The backend can also run without PostgreSQL (`DB_DRIVER=pglite`), but **ML predictions need PostgreSQL**.

### 2. Create `backend/.env`

```bash
cp backend/.env.example backend/.env        # PowerShell: Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and set these values:

```ini
DB_DRIVER=postgres
DATABASE_URL=postgresql://postgres:finquest@localhost:5432/finquest
JWT_SECRET=<long random text>
ML_SERVICE_URL=http://localhost:8000
ML_SERVICE_TOKEN=<another long random text>
SKIP_SYNTHETIC_PRICES=true
```

To make random text: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

The backend and the ML service both read this file, so the token is set once. Never commit it. If your database password has special characters, URL-encode them.

### 3. Set up the backend

```bash
cd backend
npm install
npm run migrate      # creates tables
npm run seed         # adds stocks, lessons, glossary and badges
npm run dev          # http://localhost:4000 - leave running
```

### 4. Set up the ML service (new terminal)

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate          # PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python ingest_prices.py            # downloads real NSE prices into PostgreSQL
python -m uvicorn serve:app --host 127.0.0.1 --port 8000    # leave running
```

On Windows, use `python` instead of `python3`. A trained model (`ml/models/model_v2.joblib`) is included, so you do not need to train one first.

### 5. Start the frontend (new terminal)

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

### 6. Check that it works

1. Open http://localhost:8000/health. It should show `"model_loaded": true`.
2. Open http://localhost:3000, register, then go to **Insights → ML Classifier** and pick a stock.

### If something goes wrong

| Problem | Fix |
|---|---|
| "ML Service Unavailable" in the app | Check that step 4 is still running, then look at its terminal for the reason |
| `Approved Yahoo Finance price data is stale` | Prices are over 7 days old. Run `python ingest_prices.py` again |
| `No approved Yahoo Finance price data is available` | Prices were never loaded. Run `python ingest_prices.py` |
| `ML_SERVICE_TOKEN is not configured` or `Invalid service token` | Set the token in `backend/.env`, then restart the backend and the ML service |
| `DATABASE_URL is not configured` | Set it in `backend/.env` |
| `ensurepip is not available` | `sudo apt install python3-venv`, delete `ml/.venv`, repeat step 4 |
| Yahoo Finance error 429 | Yahoo is limiting requests. Wait a few minutes and try again |

---

## Architecture

```
frontend/   React 18 + Vite + TypeScript (port 3000)
backend/    Express 4 + TypeScript + PostgreSQL (port 4000)
ml/         FastAPI + scikit-learn (port 8000, internal only)
docs/       DECISIONS.md, CONTENT_TO_VERIFY.md
```

Browser → backend `GET /api/insights/ml-prediction/:symbol` → ML service `POST /predict` → prices in PostgreSQL.

---

## The ML model

For each of 8 NSE stocks, the model classifies the next 5 trading sessions as **UP**, **SIDEWAYS** or **DOWN**.

| Step | What happens | File |
|---|---|---|
| Data | Daily prices from Yahoo Finance: 2010 onward for training, 2019 onward in the database | `ml/ingest_prices.py`, `ml/train.py` |
| Indicators | 21 features: RSI, MACD, moving averages, returns, volatility, volume and others | `ml/features.py` |
| Labels | UP or DOWN means a move larger than 0.4 × the stock's normal 5-day move | `ml/train.py` |
| Model | Random Forest and logistic regression, averaged | `ml/train.py` |
| API | Prediction, three probabilities, confidence level and plain-language insights | `ml/serve.py` |

All settings are in `ml/config.yaml`.

### How good is it?

Tested once on 27 December 2024 to 17 December 2026, which was not used to train or choose the model:

| Metric | v1 (old) | v2 (current) | Guessing |
|---|---|---|---|
| Share of predictions that were SIDEWAYS | 98.6% | 27.8% | – |
| DOWN moves caught | 0% | 15.0% | – |
| UP moves caught | 1.4% | 60.4% | – |
| Balanced accuracy | 33.3% | **37.2%** | 33.3% |
| Accuracy | 34.3% | **36.9%** | 34.4% (always the most common class) |
| Telling UP from DOWN (AUC) | 0.50 | 0.48 | 0.50 |

Both models are scored here on v2's labels. v1 was trained on fixed ±2% labels, where it scored 53.6% accuracy, but always answering SIDEWAYS scored 53.7%.

**Read this before presenting the results:**

- v2 fixes the "everything is SIDEWAYS" problem, but its edge over guessing is small.
- It has some skill at telling quiet weeks from moving weeks. In this test it had **no skill at telling UP from DOWN**.
- It leans towards UP (57% of predictions) and misses most DOWN moves.
- Do not use it for real trades. Do not relabel its output as BUY/SELL advice.

#### High and low confidence

Each prediction is marked HIGH or LOW confidence. HIGH means the model's score is at least 0.3958, a cut-off set on validation data and stored with the model.

| On the final test | Share of predictions | Accuracy | Always the most common class |
|---|---|---|---|
| HIGH | 27.7% | **43.7%** | 35.1% |
| LOW | 72.3% | 34.2% | 34.2% |

LOW predictions are no better than guessing. HIGH ones are better, but are still wrong more often than right.

Full results, including year-by-year validation, are in [ml/models/MODEL_CARD.md](ml/models/MODEL_CARD.md).

### Why v1 always said SIDEWAYS

1. **Labels:** a fixed ±2% limit made SIDEWAYS the largest class. v2 scales the limit to each stock's volatility, which gives three classes of similar size.
2. **Calibration:** v1 trained with balanced classes, but its sigmoid calibration step then undid the balancing. v2 does not use it.
3. **Features and data:** v1 used MACD in rupees, which cannot be compared between stocks, and data from 2019 only. v2 uses percentages and data from 2010.

### Retrain the model

```bash
cd ml
source .venv/bin/activate
python train.py
```

This takes about a minute. It downloads prices, validates year by year, tests on the most recent 12% of dates, and writes the model, its metadata and the model card to `ml/models/`.

1. In `ml/config.yaml`, move `data.end_date` forward and change `output.model_version` (for example to `v3`).
2. Run `python train.py`. It refuses to save a model that predicts any class less than 10% of the time.
3. **A person compares the new model card with the old one** and decides whether to release it.
4. To commit the new model, add `!ml/models/model_v3.joblib` to `.gitignore`. Restart the ML service.

To go back to the previous model, set `output.model_version: "v1"` and restart.

### Call the ML API directly

```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" -H "x-service-token: <your ML_SERVICE_TOKEN>" \
  -d '{"symbol": "TCS"}'
```

```json
{
  "symbol": "TCS", "prediction": "SIDEWAYS", "confidence": 0.3834, "confidence_level": "LOW",
  "probabilities": {"UP": 0.3198, "DOWN": 0.2968, "SIDEWAYS": 0.3834},
  "move_threshold_pct": 1.7, "horizon_days": 5, "model_version": "v2",
  "insights": ["MACD is below its signal line: short-term momentum is weakening.", "..."]
}
```

The example is shortened. `confidence` is the model's score for its answer, not a guaranteed chance of being right.

---

## Testing

```bash
cd ml && .venv/bin/python -m pytest tests -q       # PowerShell: .\.venv\Scripts\python.exe -m pytest tests -q
cd backend && npm test -- --runInBand && npm run build
cd frontend && npm test && npm run build
```

Run each line from the repository root.

## Keeping prices up to date

`python ingest_prices.py` (in `ml/`) adds new sessions for the 8 stocks in `ml/config.yaml`. It never writes synthetic data, and saves nothing unless every stock downloads and passes validation.

| Option | Effect |
|---|---|
| `--dry-run` | Download and validate only |
| `--full-history` | Download again from `data.start_date` |
| `--end-date YYYY-MM-DD` | Stop before this date |

Yahoo rows replace synthetic seed rows for the same date. If existing rows come from another source or use a different price adjustment, the import is rolled back.

For a deployed database, `.github/workflows/ingest-prices.yml` runs this every weekday at 17:00 IST. It needs a `DATABASE_URL` secret in the GitHub repository.

---

## Feature Status

| Feature | Status |
|---|---|
| Design system + landing page | ✅ Implemented and tested |
| Auth (register/login/JWT) | ✅ Implemented |
| Database schema + migrations | ✅ Implemented |
| Seed data (stocks, lessons, glossary) | ✅ Implemented with sample data |
| Learn module (lessons, quiz) | ✅ Implemented |
| Glossary | ✅ Implemented |
| Certificate PDF | ✅ Implemented |
| Market Simulator (atomic orders) | ✅ Implemented |
| Portfolio analytics | ✅ Implemented |
| Gamification (XP, badges, streaks) | ✅ Implemented |
| Insights / ML classifier | ✅ FastAPI predictions require recent approved Yahoo Finance rows in PostgreSQL and a compatible model artifact |
| AI Mentor | ⚙️ Needs AI_API_KEY in .env |
| Hindi translations | ⚙️ ~60% complete (English fallback active) |
| Live NSE prices | ⚙️ Needs live data provider |
| Dark theme | ✅ Implemented |
| Responsive layout | ✅ Implemented |
| i18n (en + hi) | ✅ Implemented (hi partial) |

---

## Environment Variables

See `backend/.env.example` for all configurable values.

Key variables:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Must be changed in production
- `AI_API_KEY` — Optional; enables AI Mentor
- `ML_SERVICE_URL` — FastAPI ML service URL (default: http://localhost:8000)
