// Live FastAPI client for the unified app.
// Base URL comes from VITE_API_BASE_URL. Auth + requests go through
// services/api.js (Bearer token, 401 refresh). When the backend is not
// configured the UI runs on demo data and shows the "demo data" badge.

import { apiRequest, isLiveMode } from './api.js';

export const isLiveApiEnabled = () => isLiveMode();

export const liveApi = {
  health: () => apiRequest('/health'),
};

// Poll helper: calls fn every ms until stopped. Returns stop().
export function poll(fn, ms = 5000) {
  let alive = true;
  const tick = async () => {
    while (alive) {
      try { await fn(); } catch { /* keep polling on failure */ }
      await new Promise((r) => setTimeout(r, ms));
    }
  };
  tick();
  return () => { alive = false; };
}
