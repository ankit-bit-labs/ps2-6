// Shared PS6 ticket store - the ONE source of truth for complaints across
// all roles.
//
// LIVE mode (VITE_API_BASE_URL + Supabase env set): all reads/writes go
// through the FastAPI backend (/api/v1/tickets) with the user's JWT.
// listTickets()/subscribe() stay synchronous: a module-level cache is kept
// fresh by a 5 s poll that only runs while the tab is visible.
// Mutations (createTicket/assignTicket/confirm) return Promises in live
// mode — callers already run inside async functions and use `await`,
// which is a no-op on the synchronous demo return values.
//
// DEMO mode: localStorage key "ps6:tickets" (unchanged behaviour).

import { apiRequest, isLiveMode } from './api.js';
import { DEMO_IDS } from './demoIds.js';

const KEY = 'ps6:tickets';
const DEMO_CONSUMER = DEMO_IDS.consumerAlias;
const DEMO_WORKERS = DEMO_IDS.workerIds;

// backend status -> frontend vocabulary used by the module UIs
const STATUS_TO_UI = {
  pending: 'open',
  assigned: 'assigned',
  accepted: 'in_progress',
  in_progress: 'in_progress',
  unable_to_complete: 'unable',
  awaiting_consumer: 'awaiting_consumer',
  awaiting_worker: 'awaiting_worker',
  solved: 'solved',
};
const UI_TO_STATUS = {
  open: 'pending', assigned: 'assigned', in_progress: 'in_progress',
  unable: 'unable_to_complete', awaiting_consumer: 'awaiting_consumer',
  awaiting_worker: 'awaiting_worker', solved: 'solved',
};
const PRIORITY_TO_UI = { red: 'Critical', yellow: 'Medium', green: 'Low' };

// ---------- demo (localStorage) implementation ----------

const seed = () => [
  {
    id: 'TKT-0001', consumer: DEMO_CONSUMER, category: 'supply',
    subject: 'No power in sector', description: 'Demo ticket - pending assignment',
    status: 'open', assigned_worker: null,
    consumer_confirmed: false, worker_confirmed: false,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  },
  {
    id: 'TKT-0002', consumer: DEMO_CONSUMER, category: 'voltageFluctuation',
    subject: 'Voltage fluctuation at feeder', description: 'Demo ticket - assigned to field worker',
    status: 'assigned', assigned_worker: DEMO_WORKERS[0],
    consumer_confirmed: false, worker_confirmed: false,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  },
  {
    id: 'TKT-0003', consumer: DEMO_CONSUMER, category: 'meterReading',
    subject: 'Incorrect meter reading', description: 'Demo ticket - resolved after both confirmations',
    status: 'solved', assigned_worker: DEMO_WORKERS[1],
    consumer_confirmed: true, worker_confirmed: true,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  },
];

const read = () => {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      const s = seed();
      window.localStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    return JSON.parse(raw);
  } catch {
    return seed();
  }
};

const write = (tickets) => {
  window.localStorage.setItem(KEY, JSON.stringify(tickets));
  window.dispatchEvent(new Event('ps6:tickets:changed'));
  return tickets;
};

const now = () => new Date().toISOString();

function recompute(t) {
  if (t.consumer_confirmed && t.worker_confirmed) t.status = 'solved';
  else if (t.worker_confirmed && !t.consumer_confirmed) t.status = 'awaiting_consumer';
  else if (t.consumer_confirmed && !t.worker_confirmed) t.status = 'awaiting_worker';
  else if (t.assigned_worker) t.status = 'assigned';
  else t.status = 'open';
  t.updated_at = now();
  return t;
}

const demoService = {
  listTickets({ consumer, worker, status } = {}) {
    let out = read();
    if (consumer) out = out.filter((t) => t.consumer === consumer);
    if (worker) out = out.filter((t) => t.assigned_worker === worker);
    if (status) out = out.filter((t) => t.status === status);
    return out;
  },

  createTicket({ consumer = DEMO_CONSUMER, category = '', subject = '', description = '' }) {
    const tickets = read();
    const id = `TKT-${String(tickets.length + 1).padStart(4, '0')}`;
    const t = {
      id, consumer, category, subject, description,
      status: 'open', assigned_worker: null,
      consumer_confirmed: false, worker_confirmed: false,
      created_at: now(), updated_at: now(),
    };
    write([...tickets, t]);
    return t;
  },

  assignTicket(id, workerId) {
    const tickets = read().map((t) => {
      if (t.id !== id) return t;
      t.assigned_worker = workerId;
      return recompute(t);
    });
    write(tickets);
    return tickets.find((t) => t.id === id);
  },

  confirm(id, party) {
    const key = party === 'consumer' ? 'consumer_confirmed' : 'worker_confirmed';
    const tickets = read().map((t) => {
      if (t.id !== id) return t;
      t[key] = true;
      return recompute(t);
    });
    write(tickets);
    return tickets.find((t) => t.id === id);
  },

  resetDemo() {
    const s = seed();
    window.localStorage.setItem(KEY, JSON.stringify(s));
    window.dispatchEvent(new Event('ps6:tickets:changed'));
    return s;
  },

  subscribe(fn) {
    const onStorage = (e) => {
      if (e.key === KEY || e.key === null) fn(read());
    };
    const onLocal = () => fn(read());
    window.addEventListener('storage', onStorage);
    window.addEventListener('ps6:tickets:changed', onLocal);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('ps6:tickets:changed', onLocal);
    };
  },
};

// ---------- live (FastAPI) implementation ----------

const toUiTicket = (t) => ({
  id: t.ticket_no || t.id,
  uid: t.id,
  consumer: t.consumer_alias || null,
  consumer_id: t.consumer_id || null,
  meter_alias: t.meter_alias || null,
  category: t.complaint_type || t.predicted_type || t.subject || 'general',
  subject: t.subject || t.description?.slice(0, 80) || '',
  description: t.description || '',
  status: STATUS_TO_UI[t.status] || t.status || 'open',
  apiStatus: t.status,
  priority: PRIORITY_TO_UI[t.priority] || t.priority || null,
  assigned_worker: t.assigned_worker || null,
  assigned_worker_id: t.assigned_worker_id || null,
  consumer_confirmed: Boolean(t.consumer_confirmed),
  worker_confirmed: Boolean(t.worker_confirmed),
  critical_facility: Boolean(t.critical_facility),
  office: t.office || null,
  predicted_hours: t.predicted_hours ?? null,
  model_version: t.model_version || null,
  created_at: t.created_at,
  updated_at: t.solved_at || t.assigned_at || t.created_at,
  solved_at: t.solved_at || null,
});

let _cache = [];
let _pollTimer = null;
let _polling = false;
const _listeners = new Set();

async function fetchTickets() {
  const rows = await apiRequest('/api/v1/tickets?limit=500');
  _cache = (rows || []).map(toUiTicket);
  _listeners.forEach((fn) => { try { fn(_cache); } catch { /* ignore */ } });
  return _cache;
}

function startPolling() {
  if (_pollTimer || typeof document === 'undefined') return;
  const tick = async () => {
    if (document.visibilityState !== 'visible') return;
    try { await fetchTickets(); } catch { /* keep polling on failure */ }
  };
  _pollTimer = setInterval(tick, 5000);
  void tick(); // immediate first load
}

function stopPollingIfIdle() {
  if (_listeners.size === 0 && _pollTimer) {
    clearInterval(_pollTimer);
    _pollTimer = null;
  }
}

const liveService = {
  listTickets({ consumer, worker, status } = {}) {
    let out = _cache;
    if (consumer) out = out.filter((t) => t.consumer === consumer);
    if (worker) out = out.filter((t) => t.assigned_worker === worker);
    if (status) {
      const apiStatus = UI_TO_STATUS[status];
      out = out.filter((t) =>
        apiStatus ? t.apiStatus === apiStatus : t.status === status);
    }
    return out;
  },

  async createTicket({ consumer, category = '', subject = '', description = '' }) {
    const created = await apiRequest('/api/v1/tickets', {
      method: 'POST',
      body: {
        subject: subject || description?.slice(0, 120) || '',
        description: description || subject || '',
        complaint_type: category || undefined,
        category: category || undefined,
        channel: 'web',
      },
    });
    await fetchTickets();
    return toUiTicket(created);
  },

  async assignTicket(id, workerId) {
    const t = await apiRequest(`/api/v1/tickets/${encodeURIComponent(id)}/assign`, {
      method: 'POST',
      body: { worker_id: workerId },
    });
    await fetchTickets();
    return toUiTicket(t);
  },

  async confirm(id, party) {
    const action = party === 'consumer' ? 'consumer-confirm' : 'worker-confirm';
    const t = await apiRequest(`/api/v1/tickets/${encodeURIComponent(id)}/${action}`, {
      method: 'POST',
      body: {},
    });
    await fetchTickets();
    return toUiTicket(t);
  },

  async override(id, fields) {
    const t = await apiRequest(`/api/v1/tickets/${encodeURIComponent(id)}/override`, {
      method: 'POST',
      body: fields,
    });
    await fetchTickets();
    return toUiTicket(t);
  },

  // Non-destructive in API mode: just refresh the cache.
  resetDemo() {
    void fetchTickets().catch(() => {});
    return _cache;
  },

  subscribe(fn) {
    _listeners.add(fn);
    startPolling();
    fn(_cache);
    return () => {
      _listeners.delete(fn);
      stopPollingIfIdle();
    };
  },
};

const impl = isLiveMode() ? liveService : demoService;

export const ps6Service = {
  DEMO_CONSUMER,
  DEMO_WORKERS,
  LIVE: isLiveMode(),
  listTickets: (...a) => impl.listTickets(...a),
  createTicket: (...a) => impl.createTicket(...a),
  assignTicket: (...a) => impl.assignTicket(...a),
  confirm: (...a) => impl.confirm(...a),
  override: (...a) => (impl.override ? impl.override(...a) : Promise.reject(new Error('override unavailable in demo mode'))),
  resetDemo: (...a) => impl.resetDemo(...a),
  subscribe: (...a) => impl.subscribe(...a),
};
