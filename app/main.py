from dotenv import load_dotenv
load_dotenv()

from datetime import date
from typing import Optional
import os
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from .models import poisson_score_probabilities, market_probabilities, value_metrics, pro_analysis
from . import provider

app = FastAPI(title="AI Betting Analyzer PRO API", version="0.4.0",
              description="Football data integration and transparent statistical analysis.")
_default_origins = "http://localhost:5173,http://127.0.0.1:5173"
_allowed_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", _default_origins).split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_allowed_origins,
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

class MatchInput(BaseModel):
    home_team: str = Field(min_length=1, max_length=80)
    away_team: str = Field(min_length=1, max_length=80)
    home_expected_goals: float = Field(gt=0, le=5)
    away_expected_goals: float = Field(gt=0, le=5)
    max_goals: int = Field(default=10, ge=5, le=15)

class ProInput(MatchInput):
    manual_odds: dict[str, float] = Field(default_factory=dict)
    @field_validator("manual_odds")
    @classmethod
    def validate_odds(cls, value):
        allowed = {"home_win", "draw", "away_win", "over_0_5", "over_1_5", "over_2_5", "over_3_5", "under_1_5", "under_2_5", "under_3_5", "btts_yes", "btts_no", "home_over_0_5", "away_over_0_5"}
        for key, odds in value.items():
            if key not in allowed or not (1 < odds <= 1000):
                raise ValueError(f"Invalid market or decimal odds: {key}")
        return value

class ValueInput(BaseModel):
    model_probability: float = Field(gt=0, lt=1)
    decimal_odds: float = Field(gt=1, le=1000)

@app.get("/health")
def health():
    return {"status": "ok", "version": "0.4.0", "provider_configured": bool(provider.API_KEY)}

@app.get("/provider/status")
def provider_status():
    try: return provider.provider_status()
    except provider.ProviderError as exc: raise HTTPException(status_code=503, detail=str(exc))

@app.get("/fixtures/live")
def live_fixtures():
    try: return {"source": "API-Football", "mode": "live", "fixtures": provider.live_fixtures()}
    except provider.ProviderError as exc: raise HTTPException(status_code=503, detail=str(exc))

@app.get("/fixtures")
def fixtures(match_date: date = Query(..., alias="date"), timezone: str = "Africa/Casablanca"):
    try: return {"source": "API-Football", "mode": "scheduled", "fixtures": provider.fixtures_by_date(match_date.isoformat(), timezone)}
    except provider.ProviderError as exc: raise HTTPException(status_code=503, detail=str(exc))

@app.get("/fixtures/{fixture_id}/statistics")
def fixture_statistics(fixture_id: int):
    try: return {"fixture_id": fixture_id, "statistics": provider.fixture_statistics(fixture_id)}
    except provider.ProviderError as exc: raise HTTPException(status_code=503, detail=str(exc))

@app.get("/fixtures/{fixture_id}/odds")
def fixture_odds(fixture_id: int):
    try: return {"fixture_id": fixture_id, "source": "API-Football", "odds": provider.fixture_odds(fixture_id)}
    except provider.ProviderError as exc: raise HTTPException(status_code=503, detail=str(exc))

@app.get("/markets")
def markets():
    return {"markets": [
        {"id": "1x2", "name": "Match Result", "status": "supported_by_goal_model"},
        {"id": "over_under", "name": "Goal totals", "status": "supported_by_goal_model"},
        {"id": "btts", "name": "Both Teams To Score", "status": "supported_by_goal_model"},
        {"id": "corners", "name": "Corners", "status": "requires_corner_history_model"},
        {"id": "cards", "name": "Cards", "status": "requires_card_history_model"},
        {"id": "player_props", "name": "Player Props", "status": "not_implemented"},
    ]}

@app.post("/analysis/goals")
def analyze_goals(payload: MatchInput):
    matrix = poisson_score_probabilities(payload.home_expected_goals, payload.away_expected_goals, payload.max_goals)
    return {"mode": "illustrative_model", "warning": "Expected-goals inputs are assumptions, not verified model estimates.",
            "teams": {"home": payload.home_team, "away": payload.away_team},
            "inputs": {"home_expected_goals": payload.home_expected_goals, "away_expected_goals": payload.away_expected_goals},
            "probabilities": market_probabilities(matrix), "score_matrix": matrix}

@app.post("/analysis/pro")
def analyze_pro(payload: ProInput):
    result = pro_analysis(payload.home_expected_goals, payload.away_expected_goals,
                          payload.max_goals, payload.manual_odds)
    result["teams"] = {"home": payload.home_team, "away": payload.away_team}
    result["odds_mode"] = "manual_and_api_supported"
    result["warning"] = "Statistical estimates only. Positive EV is not a guarantee of profit."
    return result

@app.post("/analysis/value")
def analyze_value(payload: ValueInput):
    return {**value_metrics(payload.model_probability, payload.decimal_odds),
            "warning": "EV depends on calibrated probabilities and is not a guarantee of profit."}
