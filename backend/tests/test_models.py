from app.models import poisson_score_probabilities, market_probabilities, value_metrics, pro_analysis


def test_score_matrix_sums_to_one():
    matrix = poisson_score_probabilities(1.4, 1.1, 10)
    assert abs(sum(map(sum, matrix)) - 1.0) < 1e-6


def test_market_probabilities_are_bounded():
    markets = market_probabilities(poisson_score_probabilities(1.4, 1.1))
    assert all(0 <= value <= 1 for value in markets.values())
    assert abs(markets["home_win"] + markets["draw"] + markets["away_win"] - 1) < 1e-5


def test_value_metrics():
    result = value_metrics(0.6, 2.0)
    assert result["decision"] == "POTENTIAL_VALUE"
    assert result["expected_value_percent"] == 20.0


def test_pro_analysis_has_blended_markets_and_manual_value():
    result = pro_analysis(1.5, 1.0, manual_odds={"home_win": 2.2})
    assert result["model"] == "Poisson + Dixon-Coles ensemble"
    assert "home_win" in result["probabilities"]
    assert "home_win" in result["value_analysis"]
