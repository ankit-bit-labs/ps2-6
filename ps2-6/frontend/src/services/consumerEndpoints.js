// Centralized REST API endpoint definitions for future backend integration.
// Used directly by src/services/apiAdapter.js when VITE_API_BASE_URL is configured.

export const API_ENDPOINTS = {
  auth: {
    logout: '/api/auth/logout',
    changePassword: '/api/auth/change-password',
  },
  registry: {
    divisions: '/api/divisions',
    transformers: '/api/transformers',
    employees: '/api/employees',
    consumers: '/api/consumers',
  },
  consumer: {
    profile: (consumerId) => `/api/consumers/${encodeURIComponent(consumerId)}`,
    status: (consumerId) => `/api/consumers/${encodeURIComponent(consumerId)}/status`,
  },
  meter: {
    current: (consumerId) => `/api/meters/${encodeURIComponent(consumerId)}/reading`,
    smart15Min: (consumerId) => `/api/meters/${encodeURIComponent(consumerId)}/intervals-15m`,
  },
  consumption: {
    summary: '/api/consumption', // ?consumerId=...&period=daily|weekly|monthly
  },
  notifications: {
    list: '/api/notifications',
    markAllRead: '/api/notifications/mark-all-read',
    byId: (id) => `/api/notifications/${encodeURIComponent(id)}`,
    readState: (id) => `/api/notifications/${encodeURIComponent(id)}/read`,
  },
  complaints: {
    list: '/api/complaints',
    create: '/api/complaints',
    overrideTriage: (id) => `/api/complaints/${encodeURIComponent(id)}/triage-override`,
    workerDone: (id) => `/api/complaints/${encodeURIComponent(id)}/worker-done`,
    consumerSolved: (id) => `/api/complaints/${encodeURIComponent(id)}/consumer-solved`,
    consumerNotFixed: (id) => `/api/complaints/${encodeURIComponent(id)}/not-fixed`,
  },
  preferences: {
    language: '/api/preferences/language',
  },
};
