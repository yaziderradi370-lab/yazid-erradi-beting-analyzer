import os
import time
import httpx
from typing import Any

BASE_URL = os.getenv("API_FOOTBALL_BASE_URL", "https://v3.football.api-sports.io")
API_KEY = os.getenv("API_FOOTBALL_KEY", "").strip()
_TIMEOUT = 12.0
_CACHE: dict[str, tuple[float, Any]] = {}

class ProviderError(Exception):
    pass

def _get(path: str, params: dict[str, Any] | None = None, ttl: int = 20):
    if not API_KEY:
        raise ProviderError("API_FOOTBALL_KEY is missing. Add it to backend/.env and restart the API.")
    params = params or {}
    cache_key = path + "?" + "&".join(f"{k}={v}" for k, v in sorted(params.items()))
    now = time.time()
    cached = _CACHE.get(cache_key)
    if cached and now - cached[0] < ttl:
        return cached[1]
    try:
        response = httpx.get(
            f"{BASE_URL}{path}", params=params,
            headers={"x-apisports-key": API_KEY}, timeout=_TIMEOUT
        )
        response.raise_for_status()
        data = response.json()
    except httpx.TimeoutException as exc:
        raise ProviderError("Provider timeout. Try again shortly.") from exc
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code in (401, 403):
            raise ProviderError("API key rejected or plan access denied. Check the key and subscription.") from exc
        if exc.response.status_code == 429:
            raise ProviderError("Provider rate limit reached. Wait before retrying.") from exc
        raise ProviderError(f"Provider returned HTTP {exc.response.status_code}.") from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise ProviderError("Could not read a valid response from the provider.") from exc
    errors = data.get("errors")
    if errors:
        raise ProviderError(f"Provider API error: {errors}")
    _CACHE[cache_key] = (now, data)
    return data

def provider_status():
    data = _get("/status", ttl=60)
    response = data.get("response") or {}
    account = response.get("account") or {}
    subscription = response.get("subscription") or {}
    requests = response.get("requests") or {}
    return {
        "connected": True,
        "account": account.get("firstname"),
        "plan": subscription.get("plan"),
        "requests": requests,
        "source": "API-Football"
    }

def live_fixtures():
    data = _get("/fixtures", {"live": "all"}, ttl=15)
    return data.get("response", [])

def fixtures_by_date(date: str, timezone: str = "Africa/Casablanca"):
    data = _get("/fixtures", {"date": date, "timezone": timezone}, ttl=60)
    return data.get("response", [])

def fixture_statistics(fixture_id: int):
    data = _get("/fixtures/statistics", {"fixture": fixture_id}, ttl=60)
    return data.get("response", [])

def fixture_odds(fixture_id: int):
    data = _get("/odds", {"fixture": fixture_id}, ttl=60)
    return data.get("response", [])
