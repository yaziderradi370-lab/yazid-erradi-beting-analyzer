# AI Betting Analyzer PRO — v0.5 Online deployment

React/Vite dashboard + FastAPI backend. This release adds configurable CORS for online hosting.

## Before deploying
- Keep API keys private. Never add them to React/Vite variables or commit `.env` to GitHub.
- The API-Football key is stored only in the backend environment variable `API_FOOTBALL_KEY`.
- The frontend needs the public backend URL in `VITE_API_BASE_URL` (this is a URL, not a secret).

## Deploy online with Render (two services)

### A. Upload this project to GitHub
1. Extract the ZIP.
2. Create a new empty GitHub repository.
3. Upload the **contents** of the `ai-betting-analyzer` folder (so `package.json`, `src/`, and `backend/` are at repository root).

### B. Deploy the backend first
1. In Render choose **New → Web Service**, connect the GitHub repository.
2. Set **Root Directory** to `backend`.
3. Runtime: Python 3.
4. Build Command: `pip install -r requirements.txt`
5. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
6. Add environment variable `API_FOOTBALL_KEY` with your new key.
7. Add `API_FOOTBALL_BASE_URL` = `https://v3.football.api-sports.io`.
8. Add `CORS_ORIGINS` temporarily as `http://localhost:5173` (we will update it after frontend deploy).
9. Deploy. Copy the backend URL, e.g. `https://your-api.onrender.com`.
10. Test `https://your-api.onrender.com/health` and `/docs`.

### C. Deploy the frontend
1. In Render choose **New → Static Site**, connect the same GitHub repository.
2. Leave **Root Directory** blank (repository root).
3. Build Command: `npm install && npm run build`
4. Publish Directory: `dist`
5. Add environment variable `VITE_API_BASE_URL` = your backend URL, with no trailing slash.
6. Deploy. Copy the frontend URL, e.g. `https://your-dashboard.onrender.com`.

### D. Allow the frontend to call the backend
1. Open the backend Web Service → Environment.
2. Set `CORS_ORIGINS` to your exact frontend URL, e.g. `https://your-dashboard.onrender.com`.
3. Save and redeploy/restart the backend.
4. Open the frontend and verify backend status and API-Football status.

## Local development
Backend (from `backend/`):
```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Frontend (from project root, separate terminal):
```bash
npm install
npm run dev
```
Optional root `.env` for local frontend: `VITE_API_BASE_URL=http://127.0.0.1:8000`.

## Current model limitations
The current engine is a transparent Poisson + Dixon-Coles statistical baseline. It is not a trained or calibrated AI model. xG inputs are manually supplied; historical data, rigorous backtesting, probability calibration, and dedicated corners/cards models remain future work. API-Football odds availability depends on plan and match coverage. Odds returned by the provider are exposed as raw provider data; full normalization into every model market is not yet complete.
