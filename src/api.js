const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

async function request(path) {
  const response = await fetch(`${API_BASE}${path}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `API error (${response.status})`);
  return data;
}

export const getHealth = () => request("/health");
export const getProviderStatus = () => request("/provider/status");
export const getLiveFixtures = () => request("/fixtures/live");
export const getFixturesByDate = (date) => request(`/fixtures?date=${encodeURIComponent(date)}`);
export const getFixtureStatistics = (id) => request(`/fixtures/${id}/statistics`);
export const getFixtureOdds = (id) => request(`/fixtures/${id}/odds`);

export async function postAnalysis(path, payload) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `API error (${response.status})`);
  return data;
}
