// The only file that talks to the backend.
// Empty in development (Vite forwards /api), or the backend URL for a deployed build.
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

// Carries the backend's error format: { error: { code, message, details }, requestId }.
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? `Request failed with status ${status}`);
    this.status = status;
    this.code = body?.error?.code ?? 'UNKNOWN_ERROR';
    this.details = body?.error?.details ?? null;
    this.requestId = body?.requestId ?? null;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}/api${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, { error: { code: 'NETWORK_ERROR', message: 'Cannot reach the server. Is the backend running?' } });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Builds "?a=1&b=2", leaving out empty values.
function toQuery(params = {}) {
  const entries = Object.entries(params).filter(([, value]) => value !== '' && value != null);
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export const api = {
  getStats: (signal) => request('/stats', { signal }),
  listIncidents: (params, signal) => request(`/incidents${toQuery(params)}`, { signal }),
  getIncident: (id, signal) => request(`/incidents/${encodeURIComponent(id)}`, { signal }),
  updateStatus: (id, status) => request(`/incidents/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  addNote: (id, text) => request(`/incidents/${encodeURIComponent(id)}/notes`, { method: 'POST', body: { text } }),
  sendAlert: (alert) => request('/alerts', { method: 'POST', body: alert }),
  listDeployments: (params, signal) => request(`/deployments${toQuery(params)}`, { signal }),
  createDeployment: (deployment) => request('/deployments', { method: 'POST', body: deployment }),
  analyze: (id) => request(`/incidents/${encodeURIComponent(id)}/analysis`, { method: 'POST' }),
  decideAnalysis: (id, decision) =>
    request(`/incidents/${encodeURIComponent(id)}/analysis`, { method: 'PATCH', body: { decision } }),
};
