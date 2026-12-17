# AI Betting Analyzer PRO — v0.4

A React/Vite dashboard with a FastAPI backend for football fixtures, API-Football odds retrieval, manual odds entry, and transparent statistical analysis.

## What's new in v0.4

- Live and date-based fixtures from API-Football.
- Fixture odds endpoint integration (coverage depends on the API-Football subscription and bookmaker/competition availability).
- Manual decimal odds entry alongside API-sourced odds.
- Statistical ensemble: independent Poisson + Dixon-Coles low-score correction.
- 1X2, goal totals, BTTS, scoreline probabilities, fair odds, implied probability, edge and expected value.
- Basic automated tests for the probability and value calculations.

## Important model limitation

"PRO" describes the feature set, not a claim that this is a trained AI model. The current model is a transparent statistical baseline. Expected-goals (xG) inputs are entered by the user and are not yet estimated from historical team data. No calibrated accuracy, profitable strategy, or positive return is claimed. Corners, cards and player props are not predicted by the goal model. Complete historical backtesting and calibration are still required before relying on any outputs.

## 1. Configure API-Football

1. Copy `backend/.env.example` to `backend/.env`.
2. Replace the placeholder with your new API-Football key:

```env
API_FOOTBALL_KEY=YOUR_NEW_KEY
API_FOOTBALL_BASE_URL=https://v3.football.api-sports.io
```

3. Keep `backend/.env` private. Never put the key in React files, screenshots, GitHub, or chat.
4. API-Football plan limits, fixture coverage and odds availability vary by subscription.

## 2. Start the backend (Windows PowerShell)

```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

If PowerShell blocks activation, run the venv executable directly:

```powershell
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Backend docs: http://127.0.0.1:8000/docs
Health: http://127.0.0.1:8000/health

## 3. Start the frontend

Open a second terminal at the project root:

```bash
npm install
npm run dev
```

Open the local Vite URL printed in the terminal (usually http://localhost:5173).

Optional root `.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

## 4. API endpoints

- `GET /health`
- `GET /provider/status`
- `GET /fixtures/live`
- `GET /fixtures?date=YYYY-MM-DD&timezone=Africa/Casablanca`
- `GET /fixtures/{fixture_id}/statistics`
- `GET /fixtures/{fixture_id}/odds`
- `GET /markets`
- `POST /analysis/goals`
- `POST /analysis/pro`
- `POST /analysis/value`

Example `/analysis/pro` request:

```json
{
  "home_team": "Home FC",
  "away_team": "Away FC",
  "home_expected_goals": 1.45,
  "away_expected_goals": 1.10,
  "max_goals": 10,
  "manual_odds": {
    "home_win": 2.10,
    "draw": 3.20,
    "away_win": 3.60,
    "over_2_5": 1.90,
    "btts_yes": 1.85
  }
}
```

## 5. Run backend tests

From the `backend` directory:

```bash
pytest -q
```

## Odds mode: API + manual

The dashboard retrieves provider odds for a selected fixture and supports manual decimal odds entry for the markets shown in the analysis form. API odds are currently retrieved and exposed as raw provider data; bookmaker/market normalization into the model's manual odds form is a follow-up integration step because API-Football's response structure and coverage differ by fixture and plan.
