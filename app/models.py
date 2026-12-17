from math import exp, factorial
from typing import Any


def poisson_pmf(k: int, lam: float) -> float:
    return exp(-lam) * (lam ** k) / factorial(k)


def dixon_coles_tau(home_goals: int, away_goals: int, home_lambda: float,
                    away_lambda: float, rho: float = -0.08) -> float:
    """Low-score Dixon-Coles correction; rho is a conservative baseline assumption."""
    if home_goals == 0 and away_goals == 0:
        return 1 - (home_lambda * away_lambda * rho)
    if home_goals == 0 and away_goals == 1:
        return 1 + (home_lambda * rho)
    if home_goals == 1 and away_goals == 0:
        return 1 + (away_lambda * rho)
    if home_goals == 1 and away_goals == 1:
        return 1 - rho
    return 1.0


def poisson_score_probabilities(home_lambda: float, away_lambda: float, max_goals: int = 10,
                                dixon_coles: bool = False, rho: float = -0.08):
    home = [poisson_pmf(i, home_lambda) for i in range(max_goals + 1)]
    away = [poisson_pmf(i, away_lambda) for i in range(max_goals + 1)]
    matrix = []
    for h in range(max_goals + 1):
        row = []
        for a in range(max_goals + 1):
            p = home[h] * away[a]
            if dixon_coles:
                p *= max(0.0, dixon_coles_tau(h, a, home_lambda, away_lambda, rho))
            row.append(p)
        matrix.append(row)
    # Renormalize after truncation and low-score correction.
    total = sum(map(sum, matrix)) or 1.0
    return [[round(p / total, 10) for p in row] for row in matrix]


def market_probabilities(matrix: list[list[float]]) -> dict[str, float]:
    n = len(matrix)
    markets: dict[str, float] = {
        "home_win": 0, "draw": 0, "away_win": 0,
        "over_0_5": 0, "over_1_5": 0, "over_2_5": 0, "over_3_5": 0,
        "btts_yes": 0, "home_over_0_5": 0, "away_over_0_5": 0,
    }
    for h in range(n):
        for a in range(n):
            p = matrix[h][a]
            if h > a: markets["home_win"] += p
            elif h == a: markets["draw"] += p
            else: markets["away_win"] += p
            if h + a >= 1: markets["over_0_5"] += p
            if h + a >= 2: markets["over_1_5"] += p
            if h + a >= 3: markets["over_2_5"] += p
            if h + a >= 4: markets["over_3_5"] += p
            if h > 0 and a > 0: markets["btts_yes"] += p
            if h > 0: markets["home_over_0_5"] += p
            if a > 0: markets["away_over_0_5"] += p
    markets.update({
        "under_1_5": 1 - markets["over_1_5"],
        "under_2_5": 1 - markets["over_2_5"],
        "under_3_5": 1 - markets["over_3_5"],
        "btts_no": 1 - markets["btts_yes"],
    })
    return {k: round(max(0.0, min(1.0, v)), 6) for k, v in markets.items()}


def normalize_two_way_odds(odds_a: float, odds_b: float) -> dict[str, float]:
    raw_a, raw_b = 1 / odds_a, 1 / odds_b
    total = raw_a + raw_b
    return {"selection_a": raw_a / total, "selection_b": raw_b / total,
            "overround": total - 1}


def value_metrics(probability: float, odds: float) -> dict[str, Any]:
    implied = 1 / odds
    fair_odds = 1 / probability
    ev = probability * odds - 1
    return {
        "model_probability": round(probability, 6),
        "market_implied_probability": round(implied, 6),
        "fair_odds": round(fair_odds, 4),
        "expected_value": round(ev, 6),
        "expected_value_percent": round(ev * 100, 2),
        "edge_percentage_points": round((probability - implied) * 100, 2),
        "decision": "POTENTIAL_VALUE" if ev > 0 else "NO_BET",
    }


def pro_analysis(home_lambda: float, away_lambda: float, max_goals: int = 10,
                 manual_odds: dict[str, float] | None = None) -> dict[str, Any]:
    base = poisson_score_probabilities(home_lambda, away_lambda, max_goals, False)
    dc = poisson_score_probabilities(home_lambda, away_lambda, max_goals, True)
    p_base, p_dc = market_probabilities(base), market_probabilities(dc)
    # Equal-weight ensemble: transparent blend, not a trained ML model.
    ensemble = {k: round((p_base[k] + p_dc[k]) / 2, 6) for k in p_base}
    value = {}
    for market, price in (manual_odds or {}).items():
        if market in ensemble and price > 1:
            value[market] = value_metrics(ensemble[market], price)
    top_scores = []
    for h, row in enumerate(dc):
        for a, p in enumerate(row):
            top_scores.append({"score": f"{h}-{a}", "probability": round(p, 5)})
    top_scores.sort(key=lambda x: x["probability"], reverse=True)
    return {
        "model": "Poisson + Dixon-Coles ensemble",
        "model_status": "statistical_baseline_not_trained_ml",
        "inputs": {"home_expected_goals": home_lambda, "away_expected_goals": away_lambda},
        "probabilities": ensemble,
        "model_comparison": {"poisson": p_base, "dixon_coles": p_dc},
        "value_analysis": value,
        "top_scorelines": top_scores[:5],
        "limitations": [
            "Expected-goals inputs must come from reliable team data; manually entered values are assumptions.",
            "The ensemble is not trained or calibrated on historical seasons.",
            "Corners, cards and player props are not inferred from goal rates.",
        ],
    }
