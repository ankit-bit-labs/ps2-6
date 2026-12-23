// Live map service layer — ONE interface for meters, complaints and field workers.
//
// Data sources:
//   - DEMO mode (no VITE_API_BASE_URL / Supabase): deterministic mock data persisted in
//     localStorage behind the same interface. Meter data uses aliases + approximate
//     (3-decimal, ~110 m) coordinates only; no consumer names/IDs are exposed.
//   - LIVE mode: uses the existing apiRequest() client. The backend currently has NO
//     live-map router, so the expected contract is documented below. Until a backend
//     endpoint exists, any 404/network error falls back to the mock data with the
//     "Simulated live" label and a fallbackReason for the UI.
//
// Expected backend contract (NOT implemented in backend/app/routers yet):
//
//   GET /api/v1/live-map/snapshot?role=authority|grievance_agent|field_worker|consumer
//       &divisionId=&workerId=&consumerAlias=
//   Response 200:
//   {
//     "generatedAt": "2026-12-23T10:00:00.000Z",
//     "divisions": [{ "id": "DIV-01", "code": "BBSR-N", "name": "Bhubaneswar North",
//                     "center": { "lat": 20.3555, "lng": 85.8189 }, "radiusKm": 6 }],
//     "meters": [{ "id": "...", "alias": "MTR-BBSRN-01", "divisionId": "DIV-01",
//                  "transformerAlias": "TRF-BBSRN-01", "lat": 20.35, "lng": 85.82,
//                  "status": "normal|fault|complaint_open|safety_case",
//                  "reporting": true, "lastReportedAt": "ISO" }],
//     "complaints": [{ "id": "...", "ticketId": "TKT-0001|null", "meterAlias": "...",
//                     "meterAliases": ["..."], "divisionId": "DIV-01", "lat": 20.35,
//                     "lng": 85.82, "category": "Voltage fluctuation",
//                     "status": "fault|complaint_open|safety_case", "priority": "High",
//                     "assignedWorkerId": "PM-4082|null", "consumerConfirmed": false,
//                     "workerConfirmed": false, "ticketStatus": "assigned", "fault": true }],
//     "fieldWorkers": [{ "id": "PM-4082", "alias": "FW-PM-4082", "displayName": "...",
//                        "divisionId": "DIV-01", "lat": 20.35, "lng": 85.81,
//                        "available": true, "activeTaskId": null }],
//     "outages": [{ "id": "OUT-DIV-02-01", "divisionId": "DIV-02",
//                   "approxLat": 20.3, "approxLng": 85.83, "meterAliases": ["..."],
//                   "meterCount": 4, "detectedAt": "ISO",
//                   "status": "suspected|confirmed|resolved" }]
//   }
//   Expected actions (also not implemented yet):
//     POST /api/v1/live-map/faults/simulate      { divisionId? } -> demo only
//     POST /api/v1/live-map/outages/:id/confirm  { action: "confirm"|"dismiss" }
//     POST /api/v1/live-map/tasks/:id/assign     { workerId }
//   Dual closure reuses the existing ticket endpoints via ps6Service
//   (POST /api/v1/tickets/:id/assign, /worker-confirm, /consumer-confirm).
//
// Polling transport (10 s) implements { kind, subscribe({ scope, onData, onError }) }
// so a WebSocket transport implementing the same shape can replace it later.

import { apiRequest, isApiConfigured, isLiveMode } from './api.js';
import { ps6Service } from './ps6Service.js';
import { DEMO_IDS } from './demoIds.js';

export const LIVE_MAP_POLL_MS = 10_000;
export const ODISHA_CENTER = { lat: 20.18, lng: 85.79 };
export const OSM_TILE_URL =
  import.meta.env.VITE_OSM_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export const METER_STATUS = {
  NORMAL: 'normal',
  FAULT: 'fault',
  COMPLAINT_OPEN: 'complaint_open',
  SAFETY: 'safety_case',
};

export const METER_STATUS_META = {
  [METER_STATUS.NORMAL]: {
    label: 'Normal',
    description: 'Reporting normally',
  },
  [METER_STATUS.FAULT]: {
    label: 'Fault',
    description: 'Fault or not reporting',
  },
  [METER_STATUS.COMPLAINT_OPEN]: {
    label: 'Complaint open',
    description: 'Open consumer complaint',
  },
  [METER_STATUS.SAFETY]: {
    label: 'Safety case',
    description: 'Safety hazard flagged',
  },
};

// 5 Odisha divisions (matches the authority demo divisions' Odisha coordinates).
export const ODISHA_DIVISIONS = [
  {
    id: 'DIV-01',
    code: 'BBSR-N',
    name: 'Bhubaneswar North',
    center: { lat: 20.3555, lng: 85.8189 },
    radiusKm: 6,
    areaType: 'Urban',
  },
  {
    id: 'DIV-02',
    code: 'BBSR-C',
    name: 'Bhubaneswar Central',
    center: { lat: 20.2961, lng: 85.8245 },
    radiusKm: 6,
    areaType: 'Urban',
  },
  {
    id: 'DIV-03',
    code: 'CTC-E',
    name: 'Cuttack East',
    center: { lat: 20.4625, lng: 85.8828 },
    radiusKm: 7,
    areaType: 'Urban',
  },
  {
    id: 'DIV-04',
    code: 'KHR-W',
    name: 'Khordha West',
    center: { lat: 20.1822, lng: 85.6164 },
    radiusKm: 9,
    areaType: 'Rural',
  },
  {
    id: 'DIV-05',
    code: 'PRI-S',
    name: 'Puri Coastal',
    center: { lat: 19.8135, lng: 85.8312 },
    radiusKm: 8,
    areaType: 'Semi-Urban',
  },
];

// Demo consumer area used when no explicit area is supplied (Saheed Nagar, Bhubaneswar).
export const CONSUMER_AREA = {
  divisionId: 'DIV-02',
  consumerAlias: DEMO_IDS.consumerAlias,
};

export const LIVE_MAP_ENDPOINTS = {
  snapshot: '/api/v1/live-map/snapshot', // expected; not yet present in backend
  simulateFault: '/api/v1/live-map/faults/simulate', // expected
  confirmOutage: (outageId) => `/api/v1/live-map/outages/${encodeURIComponent(outageId)}/confirm`, // expected
  assignTask: (complaintId) => `/api/v1/live-map/tasks/${encodeURIComponent(complaintId)}/assign`, // expected
};

const STORAGE_KEY = 'pm_live_map_state_v1';
const CHANGE_EVENT = 'pm:live-map:changed';
const OUTAGE_CLUSTER_KM = 1.2;
const OUTAGE_MIN_METERS = 3;
const METERS_PER_DIVISION = 48;

const WORKER_SEED = [
  {
    id: DEMO_IDS.workerIds[0],
    alias: 'FW-PM-4082',
    displayName: 'Rajesh Kumar Sharma',
    divisionId: 'DIV-01',
    lat: 20.349,
    lng: 85.812,
    available: true,
    activeTaskId: null,
  },
  {
    id: DEMO_IDS.workerIds[1],
    alias: 'FW-PM-4083',
    displayName: 'Sunita Patra',
    divisionId: 'DIV-03',
    lat: 20.455,
    lng: 85.876,
    available: true,
    activeTaskId: null,
  },
  {
    id: 'PM-4084',
    alias: 'FW-PM-4084',
    displayName: 'Subham Das',
    divisionId: 'DIV-02',
    lat: 20.302,
    lng: 85.819,
    available: true,
    activeTaskId: null,
  },
  {
    id: 'PM-4085',
    alias: 'FW-PM-4085',
    displayName: 'Ananya Panda',
    divisionId: 'DIV-04',
    lat: 20.186,
    lng: 85.62,
    available: true,
    activeTaskId: null,
  },
  {
    id: 'PM-4086',
    alias: 'FW-PM-4086',
    displayName: 'Rajesh Behera',
    divisionId: 'DIV-05',
    lat: 19.815,
    lng: 85.828,
    available: true,
    activeTaskId: null,
  },
];

const COMPLAINT_CATEGORIES = [
  'Power interruption',
  'Voltage fluctuation',
  'Meter reading mismatch',
  'Supply phase fault',
];

const round3 = (value) => Math.round(value * 1000) / 1000;
const isoNow = () => new Date().toISOString();
const isoAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString();
const clone = (value) => JSON.parse(JSON.stringify(value));

export function haversineKm(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Number.POSITIVE_INFINITY;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Suggests available field workers sorted by straight-line distance. */
export function suggestNearestWorker(workers = [], location) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    return [];
  }
  return (workers || [])
    .filter((w) => w && w.available && Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng)))
    .map((worker) => ({
      worker,
      distanceKm: haversineKm(location, { lat: Number(worker.lat), lng: Number(worker.lng) }),
    }))
    .filter((item) => Number.isFinite(item.distanceKm))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeListTickets() {
  try {
    const tickets = ps6Service.listTickets();
    return Array.isArray(tickets) ? tickets : [];
  } catch {
    return [];
  }
}

function safeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // storage can be unavailable in private mode
  }
  return null;
}

function emitChange() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // ignore
  }
}

function aliasCode(division) {
  return division.code.replace('-', '');
}

function buildSeedState() {
  const now = isoNow();
  const meters = [];
  const complaints = [];

  ODISHA_DIVISIONS.forEach((division, divIndex) => {
    const rand = mulberry32(7000 + divIndex * 211);
    const code = aliasCode(division);
    for (let i = 0; i < METERS_PER_DIVISION; i += 1) {
      const angle = rand() * Math.PI * 2;
      const distKm = Math.sqrt(rand()) * division.radiusKm * 0.9;
      const dLat = (distKm / 111) * Math.cos(angle);
      const dLng =
        (distKm / (111 * Math.cos((division.center.lat * Math.PI) / 180))) * Math.sin(angle);

      let status = METER_STATUS.NORMAL;
      let reporting = true;
      let lastReportedAt = now;

      // One confirmed single-meter fault per division, two open complaints, one safety case.
      if (i === 3) {
        status = METER_STATUS.FAULT;
        reporting = false;
        lastReportedAt = isoAgo(14);
      } else if (i === 7 || i === 21) {
        status = METER_STATUS.COMPLAINT_OPEN;
      } else if (i === 12) {
        status = METER_STATUS.SAFETY;
      }

      const meter = {
        id: `MTR-${division.id}-${String(i + 1).padStart(3, '0')}`,
        alias: `MTR-${code}-${String(i + 1).padStart(2, '0')}`,
        divisionId: division.id,
        transformerAlias: `TRF-${code}-${String((i % 6) + 1).padStart(2, '0')}`,
        lat: round3(division.center.lat + dLat),
        lng: round3(division.center.lng + dLng),
        status,
        reporting,
        lastReportedAt,
      };
      meters.push(meter);

      if (status === METER_STATUS.COMPLAINT_OPEN) {
        complaints.push({
          id: `CMP-${division.id}-${i + 1}`,
          ticketId: null,
          meterId: meter.id,
          meterAlias: meter.alias,
          divisionId: division.id,
          lat: meter.lat,
          lng: meter.lng,
          category: COMPLAINT_CATEGORIES[(divIndex + i) % COMPLAINT_CATEGORIES.length],
          status: METER_STATUS.COMPLAINT_OPEN,
          priority: i % 2 ? 'Medium' : 'High',
          assignedWorkerId: null,
          consumerConfirmed: false,
          workerConfirmed: false,
          createdAt: isoAgo(40 + i * 5),
          fault: false,
          confirmed: false,
        });
      }

      if (status === METER_STATUS.SAFETY) {
        complaints.push({
          id: `SAF-${division.id}-${i + 1}`,
          ticketId: null,
          meterId: meter.id,
          meterAlias: meter.alias,
          divisionId: division.id,
          lat: meter.lat,
          lng: meter.lng,
          category: 'Safety hazard near meter',
          status: METER_STATUS.SAFETY,
          priority: 'Critical',
          assignedWorkerId: null,
          consumerConfirmed: false,
          workerConfirmed: false,
          createdAt: isoAgo(55),
          fault: false,
          confirmed: false,
        });
      }

      if (status === METER_STATUS.FAULT) {
        complaints.push({
          id: `FLT-${division.id}-${i + 1}`,
          ticketId: null,
          meterId: meter.id,
          meterAlias: meter.alias,
          divisionId: division.id,
          lat: meter.lat,
          lng: meter.lng,
          category: i === 3 ? 'Meter not reporting' : 'Supply phase fault',
          status: METER_STATUS.FAULT,
          priority: 'High',
          assignedWorkerId: null,
          consumerConfirmed: false,
          workerConfirmed: false,
          createdAt: isoAgo(15),
          fault: true,
          confirmed: true,
        });
      }
    }
  });

  // Seed a cluster of 4 nearby non-reporting meters in DIV-02 so a "possible outage"
  // is flagged for human confirmation on first load.
  const clusterPoint = { lat: 20.3, lng: 85.829 };
  const clusterOffsets = [
    [0, 0],
    [0.002, 0.001],
    [-0.002, 0.002],
    [0.001, -0.002],
  ];
  clusterOffsets.forEach(([dLat, dLng], index) => {
    const meter = meters.find(
      (m) => m.id === `MTR-DIV-02-${String(index + 1).padStart(3, '0')}`
    );
    if (!meter) return;
    meter.lat = round3(clusterPoint.lat + dLat);
    meter.lng = round3(clusterPoint.lng + dLng);
    meter.status = METER_STATUS.FAULT;
    meter.reporting = false;
    meter.lastReportedAt = isoAgo(9 + index);
    // Remove any complaint materialised before the override.
    for (let idx = complaints.length - 1; idx >= 0; idx -= 1) {
      if (complaints[idx].meterId === meter.id) complaints.splice(idx, 1);
    }
  });

  // Link the existing seeded PS6 tickets to map complaints so dual closure works
  // end-to-end across the consumer / field-worker portals.
  const ticketMeter1 = meters.find(
    (m) => m.divisionId === 'DIV-02' && m.status === METER_STATUS.NORMAL && m.reporting
  );
  if (ticketMeter1) {
    ticketMeter1.status = METER_STATUS.COMPLAINT_OPEN;
    complaints.push({
      id: 'CMP-TKT-0001',
      ticketId: 'TKT-0001',
      meterId: ticketMeter1.id,
      meterAlias: ticketMeter1.alias,
      divisionId: ticketMeter1.divisionId,
      lat: ticketMeter1.lat,
      lng: ticketMeter1.lng,
      category: 'Power interruption',
      status: METER_STATUS.COMPLAINT_OPEN,
      priority: 'High',
      assignedWorkerId: null,
      consumerConfirmed: false,
      workerConfirmed: false,
      createdAt: isoNow(),
      fault: false,
      confirmed: false,
    });
  }
  const ticketMeter2 = meters.find(
    (m) =>
      m.divisionId === 'DIV-01' &&
      m.status === METER_STATUS.NORMAL &&
      m.reporting &&
      (!ticketMeter1 || m.id !== ticketMeter1.id)
  );
  if (ticketMeter2) {
    ticketMeter2.status = METER_STATUS.COMPLAINT_OPEN;
    complaints.push({
      id: 'CMP-TKT-0002',
      ticketId: 'TKT-0002',
      meterId: ticketMeter2.id,
      meterAlias: ticketMeter2.alias,
      divisionId: ticketMeter2.divisionId,
      lat: ticketMeter2.lat,
      lng: ticketMeter2.lng,
      category: 'Voltage fluctuation',
      status: METER_STATUS.COMPLAINT_OPEN,
      priority: 'Medium',
      assignedWorkerId: DEMO_IDS.workerIds[0],
      consumerConfirmed: false,
      workerConfirmed: false,
      ticketStatus: 'assigned',
      createdAt: isoNow(),
      fault: false,
      confirmed: false,
    });
  }

  return {
    version: 1,
    meters,
    complaints,
    outages: [],
    fieldWorkers: WORKER_SEED.map((worker) => ({ ...worker })),
  };
}

function nextOutageId(state, divisionId) {
  const prefix = `OUT-${divisionId}-`;
  let max = 0;
  state.outages.forEach((outage) => {
    if (!String(outage.id).startsWith(prefix)) return;
    const n = Number(String(outage.id).slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  });
  return `${prefix}${String(max + 1).padStart(2, '0')}`;
}

/** Groups nearby non-reporting meters into suspected outage candidates. */
function syncOutages(state) {
  let changed = false;
  const offline = state.meters.filter(
    (m) => m.reporting === false && m.status === METER_STATUS.FAULT
  );
  const coveredByConfirmed = new Set();
  state.outages.forEach((outage) => {
    if (outage.status === 'confirmed') {
      (outage.meterIds || []).forEach((id) => coveredByConfirmed.add(id));
    }
  });
  const remaining = offline.filter((m) => !coveredByConfirmed.has(m.id));
  const visited = new Set();
  const clusters = [];

  remaining.forEach((start) => {
    if (visited.has(start.id)) return;
    const queue = [start];
    visited.add(start.id);
    const group = [];
    while (queue.length) {
      const current = queue.shift();
      group.push(current);
      remaining.forEach((other) => {
        if (visited.has(other.id)) return;
        if (haversineKm(current, other) <= OUTAGE_CLUSTER_KM) {
          visited.add(other.id);
          queue.push(other);
        }
      });
    }
    if (group.length >= OUTAGE_MIN_METERS) clusters.push(group);
  });

  const existingSuspected = state.outages.filter((o) => o.status === 'suspected');
  const usedOutageIds = new Set();

  clusters.forEach((group) => {
    const meterIds = group.map((m) => m.id).sort();
    const meterAliases = group.map((m) => m.alias).sort();
    const divisionId = group[0].divisionId;
    const approxLat = round3(group.reduce((sum, m) => sum + m.lat, 0) / group.length);
    const approxLng = round3(group.reduce((sum, m) => sum + m.lng, 0) / group.length);

    const match = existingSuspected.find(
      (o) => !usedOutageIds.has(o.id) && (o.meterIds || []).some((id) => meterIds.includes(id))
    );
    if (match) {
      usedOutageIds.add(match.id);
      const sameIds =
        JSON.stringify((match.meterIds || []).slice().sort()) === JSON.stringify(meterIds);
      const sameAliases = JSON.stringify(match.meterAliases || []) === JSON.stringify(meterAliases);
      if (!sameIds || !sameAliases || match.approxLat !== approxLat || match.approxLng !== approxLng) {
        match.meterIds = meterIds;
        match.meterAliases = meterAliases;
        match.meterCount = meterIds.length;
        match.approxLat = approxLat;
        match.approxLng = approxLng;
        changed = true;
      }
      return;
    }

    const id = nextOutageId(state, divisionId);
    state.outages.push({
      id,
      divisionId,
      meterIds,
      meterAliases,
      meterCount: meterIds.length,
      approxLat,
      approxLng,
      detectedAt: isoNow(),
      status: 'suspected',
    });
    usedOutageIds.add(id);
    changed = true;
  });

  const before = state.outages.length;
  state.outages = state.outages.filter(
    (o) => o.status !== 'suspected' || usedOutageIds.has(o.id)
  );
  if (state.outages.length !== before) changed = true;
  return changed;
}

/** Keeps map complaints/meters/workers aligned with the shared PS6 ticket store. */
function reconcileWithTickets(state) {
  const tickets = safeListTickets();
  const ticketById = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  let changed = false;

  state.complaints.forEach((complaint) => {
    if (!complaint.ticketId) return;
    const ticket = ticketById.get(complaint.ticketId);
    if (!ticket) return;
    const next = {
      assignedWorkerId: ticket.assigned_worker || complaint.assignedWorkerId || null,
      consumerConfirmed: Boolean(ticket.consumer_confirmed),
      workerConfirmed: Boolean(ticket.worker_confirmed),
      ticketStatus: ticket.status || complaint.ticketStatus || 'open',
      resolved: ticket.status === 'solved' || Boolean(complaint.resolved),
    };
    Object.entries(next).forEach(([key, value]) => {
      if (complaint[key] !== value) {
        complaint[key] = value;
        changed = true;
      }
    });
    if (next.resolved && !complaint.resolvedAt) {
      complaint.resolvedAt = ticket.updated_at || isoNow();
      changed = true;
    }
    if (next.resolved) {
      const affectedMeters = complaint.outageId
        ? state.meters.filter((m) => (complaint.meterIds || []).includes(m.id))
        : state.meters.filter((m) => m.id === complaint.meterId);
      affectedMeters.forEach((meter) => {
        if (meter.status !== METER_STATUS.NORMAL || !meter.reporting) {
          meter.status = METER_STATUS.NORMAL;
          meter.reporting = true;
          meter.lastReportedAt = isoNow();
          changed = true;
        }
      });
    }
  });

  state.outages.forEach((outage) => {
    const linked = state.complaints.find((c) => c.outageId === outage.id && c.ticketId);
    if (linked?.resolved && outage.status !== 'resolved') {
      outage.status = 'resolved';
      outage.resolvedAt = linked.resolvedAt || isoNow();
      changed = true;
    }
  });

  const active = state.complaints.filter((c) => !c.resolved);
  state.fieldWorkers = state.fieldWorkers.map((worker) => {
    const task = active.find((c) => c.assignedWorkerId === worker.id);
    const available = !task;
    const activeTaskId = task ? task.id : null;
    if (worker.available !== available || worker.activeTaskId !== activeTaskId) changed = true;
    return { ...worker, available, activeTaskId };
  });

  return changed;
}

function saveState(state) {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota/storage failures are non-fatal for the demo map
  }
}

function loadState() {
  const storage = safeStorage();
  if (!storage) {
    const mem = buildSeedState();
    reconcileWithTickets(mem);
    syncOutages(mem);
    return mem;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.meters)) {
        let changed = reconcileWithTickets(parsed);
        if (syncOutages(parsed)) changed = true;
        if (changed) saveState(parsed);
        return parsed;
      }
    }
  } catch {
    // corrupt state -> reseed
  }
  const seed = buildSeedState();
  reconcileWithTickets(seed);
  syncOutages(seed);
  saveState(seed);
  return seed;
}

function divisionNameMap(divisions = ODISHA_DIVISIONS) {
  return new Map(divisions.map((d) => [d.id, d.name]));
}

function buildFullSnapshot(state) {
  const divisions = ODISHA_DIVISIONS.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    center: d.center,
    radiusKm: d.radiusKm,
    areaType: d.areaType,
  }));
  const names = divisionNameMap(divisions);
  const activeOutages = state.outages.filter(
    (o) => o.status === 'suspected' || o.status === 'confirmed'
  );

  const outages = state.outages
    .filter((o) => ['suspected', 'confirmed', 'resolved'].includes(o.status))
    .map((o) => ({
      id: o.id,
      divisionId: o.divisionId,
      divisionName: names.get(o.divisionId) || o.divisionId,
      approxLat: o.approxLat,
      approxLng: o.approxLng,
      meterAliases: o.status === 'resolved' ? [] : o.meterAliases || [],
      meterCount: o.meterCount || (o.meterAliases || []).length,
      detectedAt: o.detectedAt,
      resolvedAt: o.resolvedAt || null,
      status: o.status,
    }));

  const outageForMeter = (meterId) => {
    const outage = activeOutages.find((o) => (o.meterIds || []).includes(meterId));
    return outage ? outage.id : null;
  };

  const activeComplaints = state.complaints.filter((c) => !c.resolved).map((c) => ({
    id: c.id,
    ticketId: c.ticketId || null,
    meterId: c.meterId || null,
    meterAlias: c.meterAlias || (c.meterAliases && c.meterAliases[0]) || 'MTR',
    meterAliases: c.meterAliases || (c.meterAlias ? [c.meterAlias] : []),
    divisionId: c.divisionId,
    divisionName: names.get(c.divisionId) || c.divisionId,
    lat: c.lat,
    lng: c.lng,
    category: c.category,
    status: c.status,
    priority: c.priority || 'Medium',
    assignedWorkerId: c.assignedWorkerId || null,
    consumerConfirmed: Boolean(c.consumerConfirmed),
    workerConfirmed: Boolean(c.workerConfirmed),
    ticketStatus: c.ticketStatus || (c.ticketId ? 'open' : null),
    fault: Boolean(c.fault),
    confirmed: c.confirmed !== false,
    simulated: Boolean(c.simulated),
    outageId: c.outageId || null,
    createdAt: c.createdAt,
  }));

  return {
    generatedAt: isoNow(),
    source: 'simulated',
    demoMode: !isLiveMode(),
    pollIntervalMs: LIVE_MAP_POLL_MS,
    divisions,
    meters: state.meters.map((m) => ({
      id: m.id,
      alias: m.alias,
      divisionId: m.divisionId,
      divisionName: names.get(m.divisionId) || m.divisionId,
      transformerAlias: m.transformerAlias,
      lat: m.lat,
      lng: m.lng,
      status: m.status,
      reporting: m.reporting !== false,
      lastReportedAt: m.lastReportedAt,
      outageId: outageForMeter(m.id),
    })),
    complaints: activeComplaints,
    fieldWorkers: state.fieldWorkers.map((w) => ({
      id: w.id,
      alias: w.alias,
      displayName: w.displayName,
      divisionId: w.divisionId,
      divisionName: names.get(w.divisionId) || w.divisionId,
      lat: w.lat,
      lng: w.lng,
      available: Boolean(w.available),
      activeTaskId: w.activeTaskId || null,
    })),
    outages,
  };
}

function normalizeWorkerId(requested, workers = []) {
  if (requested && workers.some((w) => w.id === requested)) return requested;
  if (workers.some((w) => w.id === DEMO_IDS.workerIds[0])) return DEMO_IDS.workerIds[0];
  return requested || DEMO_IDS.workerIds[0];
}

function applyScope(full, scope = {}, tickets = []) {
  const role = scope.role || 'authority';
  const divisions = Array.isArray(full.divisions) && full.divisions.length ? full.divisions : ODISHA_DIVISIONS;
  const allMeters = Array.isArray(full.meters) ? full.meters : [];
  const allComplaints = Array.isArray(full.complaints) ? full.complaints : [];
  const allWorkers = Array.isArray(full.fieldWorkers) ? full.fieldWorkers : [];
  const allOutages = Array.isArray(full.outages) ? full.outages : [];
  const names = divisionNameMap(divisions);
  const decorateComplaint = (c) => ({
    ...c,
    divisionName: c.divisionName || names.get(c.divisionId) || c.divisionId,
    meterAliases: c.meterAliases || (c.meterAlias ? [c.meterAlias] : []),
  });

  if (role === 'field_worker') {
    const workerId = normalizeWorkerId(scope.workerId, allWorkers);
    const worker = allWorkers.find((w) => w.id === workerId) || null;
    const tasks = allComplaints
      .filter((c) => c.assignedWorkerId === workerId)
      .map(decorateComplaint);
    const taskMeterIds = new Set();
    tasks.forEach((task) => {
      if (task.meterId) taskMeterIds.add(task.meterId);
      (task.meterAliases || []).forEach((alias) => {
        const match = allMeters.find((m) => m.alias === alias);
        if (match) taskMeterIds.add(match.id);
      });
    });
    const linkedOutageIds = new Set(tasks.map((t) => t.outageId).filter(Boolean));
    return {
      ...full,
      role,
      scope,
      divisions,
      meters: allMeters.filter((m) => taskMeterIds.has(m.id)),
      complaints: tasks,
      tasks,
      fieldWorkers: worker ? [worker] : [],
      outages: allOutages.filter(
        (o) =>
          linkedOutageIds.has(o.id) && (o.status === 'suspected' || o.status === 'confirmed')
      ),
      consumerTickets: [],
      focusDivisionId: worker?.divisionId || null,
    };
  }

  if (role === 'consumer') {
    const divisionId = scope.areaDivisionId || CONSUMER_AREA.divisionId;
    const consumerAlias = scope.consumerAlias || CONSUMER_AREA.consumerAlias;
    const areaDivisions = divisions.filter((d) => d.id === divisionId);
    const areaName = (areaDivisions[0] && areaDivisions[0].name) || names.get(divisionId) || 'Your area';
    const outages = allOutages
      .filter(
        (o) =>
          o.divisionId === divisionId &&
          ['suspected', 'confirmed', 'resolved'].includes(o.status)
      )
      .map((o) => ({
        id: o.id,
        divisionId: o.divisionId,
        divisionName: o.divisionName || areaName,
        approxLat: o.approxLat,
        approxLng: o.approxLng,
        meterCount: o.meterCount || (o.meterAliases ? o.meterAliases.length : 0),
        // Consumers see only area outage status — no meter aliases.
        meterAliases: [],
        detectedAt: o.detectedAt,
        resolvedAt: o.resolvedAt || null,
        status: o.status,
      }));
    const consumerTickets = (tickets || [])
      .filter((t) => t.consumer === consumerAlias)
      .map((t) => ({
        id: t.id,
        subject: t.subject || t.category || 'Complaint',
        category: t.category || 'general',
        status: t.status || 'open',
        assignedWorkerId: t.assigned_worker || null,
        consumerConfirmed: Boolean(t.consumer_confirmed),
        workerConfirmed: Boolean(t.worker_confirmed),
        updatedAt: t.updated_at || t.created_at || isoNow(),
        divisionId,
      }));
    return {
      ...full,
      role,
      scope,
      divisions: areaDivisions,
      meters: [],
      complaints: [],
      tasks: [],
      fieldWorkers: [],
      outages,
      consumerTickets,
      area: { divisionId, divisionName: areaName, consumerAlias },
      focusDivisionId: divisionId,
    };
  }

  // authority & grievance_agent (dispatch) see all divisions.
  const activeOutages = allOutages.filter(
    (o) => o.status === 'suspected' || o.status === 'confirmed'
  );
  return {
    ...full,
    role,
    scope,
    divisions,
    meters: allMeters,
    complaints: allComplaints.map(decorateComplaint),
    tasks: [],
    fieldWorkers: allWorkers,
    outages: activeOutages,
    consumerTickets: [],
    focusDivisionId: scope.divisionId || null,
  };
}

function normalizeLiveSnapshot(raw, scope) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const full = {
    generatedAt: source.generatedAt || isoNow(),
    source: 'live',
    demoMode: !isLiveMode(),
    pollIntervalMs: LIVE_MAP_POLL_MS,
    divisions:
      Array.isArray(source.divisions) && source.divisions.length
        ? source.divisions
        : ODISHA_DIVISIONS,
    meters: (Array.isArray(source.meters) ? source.meters : []).map((m) => ({
      ...m,
      status: m.status || METER_STATUS.NORMAL,
      reporting: m.reporting !== false,
    })),
    complaints: (Array.isArray(source.complaints) ? source.complaints : []).map((c) => ({
      ...c,
      status: c.status || METER_STATUS.COMPLAINT_OPEN,
    })),
    fieldWorkers: Array.isArray(source.fieldWorkers) ? source.fieldWorkers : [],
    outages: (Array.isArray(source.outages) ? source.outages : []).map((o) => ({
      ...o,
      status: o.status || 'suspected',
    })),
  };
  return applyScope(full, scope, Array.isArray(source.tickets) ? source.tickets : []);
}

// The live-map router is not implemented in the backend yet. Only a missing
// endpoint (or a network failure) falls back to simulated data; auth/server
// errors are surfaced so the UI can show its error state.
function isMissingEndpointError(err) {
  const status = err?.status;
  return !status || status === 404 || status === 405 || status === 501;
}

export async function getLiveMapSnapshot(scope = {}) {
  if (isApiConfigured()) {
    try {
      const params = new URLSearchParams({ role: scope.role || 'authority' });
      if (scope.divisionId) params.set('divisionId', scope.divisionId);
      if (scope.workerId) params.set('workerId', scope.workerId);
      if (scope.consumerAlias) params.set('consumerAlias', scope.consumerAlias);
      const raw = await apiRequest(`${LIVE_MAP_ENDPOINTS.snapshot}?${params.toString()}`);
      return normalizeLiveSnapshot(raw, scope);
    } catch (err) {
      if (!isMissingEndpointError(err)) throw err;
      const state = loadState();
      const tickets = safeListTickets();
      const snap = applyScope(buildFullSnapshot(state), scope, tickets);
      return {
        ...snap,
        source: 'simulated',
        demoMode: !isLiveMode(),
        fallbackReason:
          err?.message ||
          'Expected live-map endpoint is not available yet — showing simulated live data.',
      };
    }
  }

  const state = loadState();
  const tickets = safeListTickets();
  return applyScope(buildFullSnapshot(state), scope, tickets);
}

/**
 * Polling transport. Any transport with the same shape
 * `{ kind, subscribe({ scope, onData, onError }) -> unsubscribe }`
 * (e.g. a WebSocket transport) can be passed to subscribeLiveMap later.
 */
export function createLiveMapPollingTransport({ intervalMs = LIVE_MAP_POLL_MS } = {}) {
  return {
    kind: 'polling',
    subscribe({ scope, onData, onError } = {}) {
      let stopped = false;
      let inFlight = false;
      const tick = async () => {
        if (stopped || inFlight) return;
        inFlight = true;
        try {
          const snapshot = await getLiveMapSnapshot(scope);
          if (!stopped) onData?.(snapshot);
        } catch (err) {
          if (!stopped) onError?.(err);
        } finally {
          inFlight = false;
        }
      };
      void tick();
      const timer =
        typeof window !== 'undefined'
          ? window.setInterval(() => {
              if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
              void tick();
            }, intervalMs)
          : null;
      return () => {
        stopped = true;
        if (timer !== null) window.clearInterval(timer);
      };
    },
  };
}

export function subscribeLiveMap(scope = {}, handlers = {}, transport = null) {
  const activeTransport = transport || createLiveMapPollingTransport();
  return activeTransport.subscribe({ scope, ...handlers });
}

function assertDemoMode(actionLabel) {
  if (isLiveMode()) {
    throw new Error(`${actionLabel} is only available in demo mode.`);
  }
}

/** Demo-only: adds a simulated meter fault and re-runs nearby outage detection. */
export async function simulateFault({ divisionId } = {}) {
  assertDemoMode('Simulate fault');
  const state = loadState();
  const candidates = state.meters.filter(
    (m) =>
      m.status === METER_STATUS.NORMAL &&
      m.reporting !== false &&
      (!divisionId || divisionId === 'ALL' || m.divisionId === divisionId)
  );
  if (!candidates.length) {
    throw new Error('No healthy meters are available in the selected division.');
  }
  const meter = candidates[Math.floor(Math.random() * candidates.length)];
  meter.status = METER_STATUS.FAULT;
  meter.reporting = false;
  meter.lastReportedAt = isoAgo(4);
  state.complaints.push({
    id: `FLT-SIM-${Date.now().toString(36).toUpperCase()}`,
    ticketId: null,
    meterId: meter.id,
    meterAlias: meter.alias,
    divisionId: meter.divisionId,
    lat: meter.lat,
    lng: meter.lng,
    category: 'Simulated meter fault (demo)',
    status: METER_STATUS.FAULT,
    priority: 'High',
    assignedWorkerId: null,
    consumerConfirmed: false,
    workerConfirmed: false,
    createdAt: isoNow(),
    fault: true,
    confirmed: true,
    simulated: true,
  });
  syncOutages(state);
  reconcileWithTickets(state);
  saveState(state);
  emitChange();
  return { meterAlias: meter.alias, divisionId: meter.divisionId };
}

/** Human confirmation of a possible outage; "confirm" turns it into a confirmed fault. */
export async function confirmOutage(outageId, action = 'confirm') {
  if (isApiConfigured()) {
    try {
      await apiRequest(LIVE_MAP_ENDPOINTS.confirmOutage(outageId), {
        method: 'POST',
        body: { action },
      });
      return { live: true };
    } catch (err) {
      // Expected endpoint not implemented yet — apply the same action to the mock store.
      if (!isMissingEndpointError(err)) throw err;
    }
  }
  const state = loadState();
  const outage = state.outages.find((o) => o.id === outageId && o.status === 'suspected');
  if (!outage) throw new Error('Possible outage not found or already reviewed.');

  if (action === 'dismiss') {
    (outage.meterIds || []).forEach((meterId) => {
      const meter = state.meters.find((m) => m.id === meterId);
      if (meter) {
        meter.status = METER_STATUS.NORMAL;
        meter.reporting = true;
        meter.lastReportedAt = isoNow();
      }
    });
    state.outages = state.outages.filter((o) => o.id !== outageId);
    state.complaints = state.complaints.filter(
      (c) => !((c.meterId && outage.meterIds.includes(c.meterId)) && c.simulated)
    );
    reconcileWithTickets(state);
    syncOutages(state);
    saveState(state);
    emitChange();
    return { live: false, action: 'dismiss' };
  }

  outage.status = 'confirmed';
  outage.confirmedAt = isoNow();
  const meterIds = outage.meterIds || [];
  const meters = meterIds.map((id) => state.meters.find((m) => m.id === id)).filter(Boolean);
  const primary = meters[0] || null;
  const complaint = {
    id: `FLT-${outage.id}`,
    ticketId: null,
    meterId: primary ? primary.id : null,
    meterIds,
    meterAlias: outage.meterAliases?.[0] || 'MTR',
    meterAliases: outage.meterAliases || [],
    divisionId: outage.divisionId,
    lat: outage.approxLat,
    lng: outage.approxLng,
    category: `Possible outage — ${outage.meterAliases?.length || meters.length} meters not reporting`,
    status: METER_STATUS.FAULT,
    priority: 'Critical',
    assignedWorkerId: null,
    consumerConfirmed: false,
    workerConfirmed: false,
    createdAt: isoNow(),
    fault: true,
    confirmed: true,
    outageId: outage.id,
  };
  state.complaints.push(complaint);
  reconcileWithTickets(state);
  saveState(state);
  emitChange();
  return { live: false, action: 'confirm', outageId: outage.id };
}

/** Human assignment: assigns a worker to a confirmed fault, creating the PS6 ticket. */
export async function assignWorker(complaintId, workerId) {
  if (!complaintId || !workerId) throw new Error('A fault and field worker are required.');
  if (isApiConfigured()) {
    try {
      await apiRequest(LIVE_MAP_ENDPOINTS.assignTask(complaintId), {
        method: 'POST',
        body: { workerId },
      });
      return { live: true };
    } catch (err) {
      // Expected endpoint not implemented yet — apply the same action to the mock store.
      if (!isMissingEndpointError(err)) throw err;
    }
  }
  const state = loadState();
  reconcileWithTickets(state);
  const complaint = state.complaints.find((c) => c.id === complaintId && !c.resolved);
  if (!complaint) throw new Error('Fault task not found.');
  const worker = state.fieldWorkers.find((w) => w.id === workerId);
  if (!worker) throw new Error('Field worker not found.');
  if (!worker.available) throw new Error('Selected field worker is no longer available.');

  let ticketId = complaint.ticketId;
  if (!ticketId) {
    const created = await Promise.resolve(
      ps6Service.createTicket({
        consumer: CONSUMER_AREA.consumerAlias,
        category: complaint.category || 'fault',
        subject: `${complaint.category || 'Fault'} — ${complaint.meterAlias}`,
        description: `Field assignment for ${complaint.meterAlias} (${complaint.divisionName || complaint.divisionId}). Approximate location ${complaint.lat}, ${complaint.lng}.`,
      })
    );
    ticketId = created?.id || null;
  }
  if (!ticketId) throw new Error('Could not create a task ticket.');
  await Promise.resolve(ps6Service.assignTicket(ticketId, workerId));

  complaint.ticketId = ticketId;
  complaint.assignedWorkerId = workerId;
  complaint.ticketStatus = 'assigned';
  complaint.confirmed = true;
  complaint.assignedAt = isoNow();
  reconcileWithTickets(state);
  saveState(state);
  emitChange();
  return { live: false, ticketId, workerId };
}

/** Dual closure: worker or consumer confirms their side via the existing PS6 flow. */
export async function confirmTask(ticketId, party) {
  if (!ticketId || !['worker', 'consumer'].includes(party)) {
    throw new Error('A ticket and confirming party are required.');
  }
  await Promise.resolve(ps6Service.confirm(ticketId, party));
  const state = loadState();
  reconcileWithTickets(state);
  saveState(state);
  emitChange();
  const ticket = safeListTickets().find((t) => t.id === ticketId) || null;
  return ticket;
}

export function resetMockState() {
  const storage = safeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  emitChange();
}

export const liveMapService = {
  POLL_MS: LIVE_MAP_POLL_MS,
  ODISHA_CENTER,
  OSM_TILE_URL,
  OSM_ATTRIBUTION,
  DIVISIONS: ODISHA_DIVISIONS,
  CONSUMER_AREA,
  STATUS: METER_STATUS,
  STATUS_META: METER_STATUS_META,
  ENDPOINTS: LIVE_MAP_ENDPOINTS,
  isDemoMode: () => !isLiveMode(),
  getSnapshot: getLiveMapSnapshot,
  subscribe: subscribeLiveMap,
  createPollingTransport: createLiveMapPollingTransport,
  simulateFault,
  confirmOutage,
  assignWorker,
  confirmTask,
  suggestNearestWorker,
  haversineKm,
  resetMockState,
};

export default liveMapService;
