// ============================================================================
// Shared API Adapter (Single Entry Point for ALL Reads & Writes)
// Matches docs/frontend_api_contract.md
// Modes:
//   - "backend" (default): calls FastAPI backend at VITE_API_BASE_URL
//   - "mock" (fallback): runs contract-compliant local store via localStorage
// ============================================================================

import { API_CONFIG, API_ENDPOINTS } from './authorityApiConfig.js';
import { apiRequest, setAuthToken } from './authorityHttpClient.js';
import {
  computeComplaintAssessment,
  OFFICER_ROSTER,
  createSeedState,
} from './authorityDemoData.js';
import {
  loadAppState,
  saveAppState,
  resetAppState,
  loadActiveUserId,
  saveActiveUserId,
} from '../utils/authority/storage.js';
import {
  applyFieldWorkDone,
  applyConsumerFeedback,
  applyOfficerReview,
  applyComplaintOverride,
} from '../utils/authority/calculations.js';

function createMemoryStorage() {
  let state = createSeedState();
  let activeUserId = 'EMP-001';
  return {
    read: () => state,
    write: (next) => {
      state = next;
      return next;
    },
    reset: () => {
      state = createSeedState();
      return state;
    },
    getUser: () => activeUserId,
    setUser: (id) => {
      activeUserId = id;
    },
  };
}

export function createApiAdapter({
  mode = API_CONFIG.mode,
  fetchImpl = null,
  storage = null,
} = {}) {
  const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  const store =
    storage ||
    (isBrowser
      ? {
          read: loadAppState,
          write: (next) => {
            saveAppState(next);
            return next;
          },
          reset: resetAppState,
          getUser: loadActiveUserId,
          setUser: saveActiveUserId,
        }
      : createMemoryStorage());

  let activeMode = mode; // 'backend' | 'mock'
  let connectionStatus = mode === 'mock' ? 'mock' : 'checking'; // 'checking' | 'connected' | 'offline_fallback' | 'mock'
  let lastError = null;
  let lastCheckedAt = null;
  const listeners = new Set();

  const notify = () => {
    const snap = getStatus();
    listeners.forEach((fn) => fn(snap));
  };

  const getStatus = () => ({
    requestedMode: mode,
    activeMode,
    connectionStatus,
    baseUrl: API_CONFIG.baseUrl,
    lastError,
    lastCheckedAt,
  });

  const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  const callBackend = async (path, options = {}) => {
    if (fetchImpl) {
      const response = await fetchImpl(`${API_CONFIG.baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: {
          Accept: 'application/json',
          ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    }
    return apiRequest(path, options);
  };

  async function withFallback(backendFn, mockFn) {
    if (activeMode === 'mock') {
      return mockFn();
    }
    try {
      const result = await backendFn();
      if (connectionStatus !== 'connected') {
        connectionStatus = 'connected';
        lastError = null;
        lastCheckedAt = new Date().toISOString();
        notify();
      }
      return result;
    } catch (err) {
      lastError = err?.message || 'Backend unreachable';
      lastCheckedAt = new Date().toISOString();
      connectionStatus = 'offline_fallback';
      activeMode = 'mock';
      notify();
      return mockFn();
    }
  }

  return {
    getStatus,
    subscribe,

    /** Switch manually between 'backend' and 'mock' */
    setMode(nextMode) {
      activeMode = nextMode === 'backend' ? 'backend' : 'mock';
      connectionStatus = activeMode === 'mock' ? 'mock' : 'checking';
      lastError = null;
      notify();
      return getStatus();
    },

    /** GET /health — connection test with clear status update */
    async testConnection() {
      connectionStatus = 'checking';
      notify();
      try {
        const res = await callBackend(API_ENDPOINTS.health);
        activeMode = 'backend';
        connectionStatus = 'connected';
        lastError = null;
        lastCheckedAt = new Date().toISOString();
        notify();
        return { ok: true, status: connectionStatus, data: res };
      } catch (err) {
        activeMode = 'mock';
        connectionStatus = 'offline_fallback';
        lastError = err?.message || 'FastAPI backend unreachable';
        lastCheckedAt = new Date().toISOString();
        notify();
        return { ok: false, status: connectionStatus, error: lastError };
      }
    },

    /** GET /bootstrap */
    async bootstrap() {
      return withFallback(
        () => callBackend(API_ENDPOINTS.bootstrap),
        () => ({
          state: store.read(),
          activeUserId: store.getUser(),
          source: 'mock',
        })
      );
    },

    /** POST /auth/login */
    async login({ email, password, userId }) {
      return withFallback(
        async () => {
          const res = await callBackend(API_ENDPOINTS.login, {
            method: 'POST',
            body: userId ? { userId } : { email, password },
          });
          if (res.token && isBrowser) setAuthToken(res.token);
          return res;
        },
        () => {
          const local = store.read();
          const matched = userId
            ? local.users.find((u) => u.id === userId)
            : local.users.find(
                (u) =>
                  u.email.toLowerCase() === String(email || '').trim().toLowerCase() &&
                  u.accessKey === password
              );
          if (!matched) throw new Error('Invalid email or access key.');
          if (matched.status !== 'Active') throw new Error('This account is currently deactivated.');
          store.setUser(matched.id);
          return { user: matched, token: null, source: 'mock' };
        }
      );
    },

    /** POST /auth/logout */
    async logout() {
      if (activeMode === 'backend') {
        try {
          await callBackend(API_ENDPOINTS.logout, { method: 'POST' });
        } catch {
          // Ignore network error during logout
        }
        if (isBrowser) setAuthToken('');
      }
      store.setUser(null);
      return { ok: true };
    },

    /** POST /complaints — Consumer complaint form + Emergency button */
    async createComplaint(payload, actorLabel = 'Meter 001') {
      return withFallback(
        () => callBackend(API_ENDPOINTS.complaints, { method: 'POST', body: payload }),
        () => {
          const prev = store.read();
          const consumer = prev.consumers.find((c) => c.id === payload.consumerId) || prev.consumers[0];
          const division = prev.divisions.find((d) => d.id === consumer.divisionId);
          if (!consumer || !division) throw new Error('Consumer or division not found.');

          const uiCategory = payload.isEmergency
            ? 'Fallen Wire / Safety Danger'
            : payload.uiCategory || payload.category || 'No Supply / Outage';

          const existingOnTransformer = prev.complaints.filter(
            (c) =>
              c.transformerId === consumer.transformerId &&
              c.status !== 'Resolved' &&
              (c.uiCategory === 'No Supply / Outage' || c.uiCategory === 'Transformer Failure')
          ).length;

          const clusterCount =
            uiCategory === 'No Supply / Outage' || uiCategory === 'Transformer Failure'
              ? existingOnTransformer + 1
              : 1;

          const effectiveCriticalFacility =
            payload.criticalFacility && payload.criticalFacility !== 'None'
              ? payload.criticalFacility
              : consumer.criticalFacility;

          const assessment = computeComplaintAssessment({
            uiCategory,
            description: payload.description || '',
            isFallenWireDanger: Boolean(payload.isFallenWireDanger || payload.isEmergency),
            isEmergency: Boolean(payload.isEmergency),
            criticalFacility: effectiveCriticalFacility,
            clusterCount,
            slaConfig: prev.slaConfig,
            divisionSubDivision: division.subDivision,
          });

          const now = Date.now();
          const nextNum = prev.complaints.length + 1;
          const id = `CMP-2026-${String(nextNum).padStart(4, '0')}`;
          const officerId = division.officers[0] || 'EMP-003';
          const officerName = OFFICER_ROSTER[officerId] || 'Division Officer (Demo)';

          const record = {
            id,
            consumerId: consumer.id,
            consumerAlias: consumer.alias,
            consumerName: consumer.alias,
            registrationNo: consumer.registrationNo,
            mobile: consumer.mobile,
            circle: consumer.circle,
            divisionId: division.id,
            divisionName: division.name,
            subDivision: consumer.subDivision,
            section: consumer.section,
            areaType: consumer.areaType,
            tariffCategory: consumer.tariffCategory,
            transformerId: consumer.transformerId,
            channel: 'Web/App',
            uiCategory,
            category: uiCategory,
            description: String(payload.description || 'Emergency safety alert triggered.').trim(),
            isFallenWireDanger: Boolean(payload.isFallenWireDanger || payload.isEmergency),
            isEmergency: Boolean(payload.isEmergency),
            criticalFacility: effectiveCriticalFacility,
            submissionDate: new Date(now).toISOString(),
            deadline: new Date(now + assessment.targetHours * 3600 * 1000).toISOString(),
            resolutionDate: null,
            assignedOfficerId: officerId,
            assignedOfficer: officerName,
            status: 'Pending',
            priority: assessment.priority,
            priorityScore: assessment.priorityScore,
            targetHours: assessment.targetHours,
            expectedHours: assessment.expectedHours,
            mayExceedTarget: assessment.mayExceedTarget,
            mayExceedSource: 'rule',
            prediction: assessment,
            fieldWorkerConfirmed: false,
            consumerConfirmed: false,
            remarks: assessment.safetyLane
              ? 'Emergency Safety-lane dispatch queued immediately.'
              : 'Submitted via Web/App channel.',
            mapCoords: {
              x: division.labelPos.x + Math.round((Math.random() - 0.5) * 90),
              y: division.labelPos.y + Math.round((Math.random() - 0.5) * 70),
            },
            demoCoords: consumer.demoCoords,
            overrideHistory: [],
            history: [
              {
                timestamp: new Date(now).toISOString(),
                action: payload.isEmergency ? 'EMERGENCY Button Triggered' : 'Complaint Submitted',
                actor: actorLabel || consumer.alias,
                note: `${uiCategory} · Channel: Web/App · ${assessment.safetyLane ? 'Safety Lane' : 'Standard Triage'}`,
              },
              {
                timestamp: new Date(now + 1000).toISOString(),
                action: `Estimate Generated (${assessment.source})`,
                actor: 'Triage Engine',
                note: `${assessment.predictedType} · ${assessment.priorityTier} (score ${assessment.priorityScore})`,
              },
            ],
          };

          store.write({ ...prev, complaints: [record, ...prev.complaints] });
          return record;
        }
      );
    },

    /** PATCH /complaints/:id — Update metadata / status (enforces dual-closure guard) */
    async updateComplaint(complaintId, patch, actorName = 'Officer (Demo)') {
      return withFallback(
        () => callBackend(API_ENDPOINTS.complaintById(complaintId), { method: 'PATCH', body: patch }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.complaints.map((cmp) => {
            if (cmp.id !== complaintId) return cmp;
            let nextStatus = patch.status || cmp.status;
            // Enforce dual confirmation rule even on generic PATCH
            if (
              nextStatus === 'Resolved' &&
              !(cmp.fieldWorkerConfirmed && cmp.consumerConfirmed) &&
              !patch.officerOverrideAccept
            ) {
              nextStatus = 'Awaiting Confirmation';
            }
            const nextExpected =
              patch.expectedHours != null ? Number(patch.expectedHours) : cmp.expectedHours;
            const nextTarget =
              patch.targetHours != null ? Number(patch.targetHours) : cmp.targetHours;
            updated = {
              ...cmp,
              ...patch,
              status: nextStatus,
              expectedHours: nextExpected,
              targetHours: nextTarget,
              mayExceedTarget: nextExpected > nextTarget,
              mayExceedSource: 'rule',
              resolutionDate: nextStatus === 'Resolved' ? new Date().toISOString() : cmp.resolutionDate,
              history: [
                ...(cmp.history || []),
                {
                  timestamp: new Date().toISOString(),
                  action: `Status updated: ${nextStatus}`,
                  actor: actorName,
                  note: patch.historyNote || patch.remarks || 'Updated by officer.',
                },
              ],
            };
            return updated;
          });
          if (updated) store.write({ ...prev, complaints: next });
          return updated;
        }
      );
    },

    /** POST /complaints/:id/override — Override ML estimate (REASON REQUIRED) */
    async overrideComplaint(complaintId, overridePayload, actorName = 'Agent (Demo)') {
      const reason = String(overridePayload?.reason || '').trim();
      if (!reason) {
        throw new Error('Override reason is required.');
      }
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.complaintOverride(complaintId), {
            method: 'POST',
            body: overridePayload,
          }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.complaints.map((cmp) => {
            if (cmp.id !== complaintId) return cmp;
            updated = applyComplaintOverride(cmp, overridePayload, actorName);
            return updated;
          });
          if (!updated) throw new Error('Complaint not found.');
          store.write({ ...prev, complaints: next });
          return updated;
        }
      );
    },

    /** POST /complaints/:id/confirm-work-done — Field Worker clicks "Work done" */
    async confirmWorkDone(complaintId, actorName = 'M. Behera (Demo)', note = '') {
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.complaintWorkDone(complaintId), {
            method: 'POST',
            body: { actorName, note },
          }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.complaints.map((cmp) => {
            if (cmp.id !== complaintId) return cmp;
            updated = applyFieldWorkDone(cmp, actorName, note);
            return updated;
          });
          if (!updated) throw new Error('Complaint not found.');
          store.write({ ...prev, complaints: next });
          return updated;
        }
      );
    },

    /** POST /complaints/:id/consumer-feedback — Consumer clicks "Solved" or "Not fixed" */
    async submitConsumerFeedback(complaintId, outcome, actorName = 'Meter 001', note = '') {
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.complaintConsumerFeedback(complaintId), {
            method: 'POST',
            body: { outcome, note },
          }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.complaints.map((cmp) => {
            if (cmp.id !== complaintId) return cmp;
            updated = applyConsumerFeedback(cmp, outcome, actorName, note);
            return updated;
          });
          if (!updated) throw new Error('Complaint not found.');
          store.write({ ...prev, complaints: next });
          return updated;
        }
      );
    },

    /** POST /complaints/:id/officer-review — Officer accepts, reopens, or reassigns Under Review */
    async submitOfficerReview(complaintId, payload, actorName = 'R. Mohanty (Demo)') {
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.complaintOfficerReview(complaintId), {
            method: 'POST',
            body: payload,
          }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.complaints.map((cmp) => {
            if (cmp.id !== complaintId) return cmp;
            updated = applyOfficerReview(cmp, payload, actorName);
            return updated;
          });
          if (!updated) throw new Error('Complaint not found.');
          store.write({ ...prev, complaints: next });
          return updated;
        }
      );
    },

    /** POST /consumers — Add aliased smart meter */
    async createConsumer(form) {
      return withFallback(
        () => callBackend(API_ENDPOINTS.consumers, { method: 'POST', body: form }),
        () => {
          const prev = store.read();
          const seq = prev.consumers.length + 1;
          const alias = `Meter ${String(seq).padStart(3, '0')}`;
          const div = prev.divisions.find((d) => d.id === form.divisionId) || prev.divisions[0];
          const trf = prev.transformers.find((t) => t.divisionId === div.id) || prev.transformers[0];
          const monthly = Number(form.monthlyConsumptionKWh) || 540;
          const newConsumer = {
            id: `MTR-${String(seq).padStart(3, '0')}`,
            alias,
            name: alias,
            registrationNo: `REG-OD-${String(seq).padStart(4, '0')}`,
            connectionNo: `CN-${div.code}-${String(seq).padStart(4, '0')}`,
            circle: div.circle,
            divisionId: div.id,
            divisionName: div.name,
            subDivision: div.subDivision,
            section: div.section,
            areaType: div.areaType,
            tariffCategory: form.category || 'LT-Domestic',
            category: form.category || 'LT-Domestic',
            criticalFacility: form.criticalFacility || 'None',
            transformerId: trf.id,
            segmentId: 'SEG-2',
            meterNo: `SM-OD-${10000 + seq * 17}`,
            meterReading: 8400 + monthly,
            previousReading: 8400,
            monthlyConsumptionKWh: monthly,
            billIllustrativeINR: Math.round(monthly * prev.pilotScale.illustrativeRateINRPerKWh),
            sanctionedLoadKW: Number(form.sanctionedLoadKW) || 3,
            mobile: `0000-000-${String(100 + seq)}`,
            email: `meter${String(seq).padStart(3, '0')}@example.test`,
            zoneLabel: `${div.sampleZone} · ${trf.id}`,
            meterHealth: 'Normal',
            healthSource: 'rule',
            status: 'Active',
            investigationNote: 'Newly added aliased smart meter (Demo).',
            demoCoords: trf.demoCoords,
            consumptionHistory: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'].map((month) => ({
              month,
              kwh: monthly,
            })),
          };
          store.write({ ...prev, consumers: [newConsumer, ...prev.consumers] });
          return newConsumer;
        }
      );
    },

    /** PATCH /consumers/:id/meter */
    async updateMeterReading(consumerId, reading) {
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.consumerMeter(consumerId), {
            method: 'PATCH',
            body: { meterReading: reading },
          }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.consumers.map((c) => {
            if (c.id !== consumerId) return c;
            const delta = Math.max(0, reading - c.previousReading);
            const nextHistory = [...(c.consumptionHistory || [])];
            if (nextHistory.length) {
              nextHistory[nextHistory.length - 1] = {
                ...nextHistory[nextHistory.length - 1],
                kwh: delta,
              };
            }
            updated = {
              ...c,
              meterReading: reading,
              monthlyConsumptionKWh: delta,
              billIllustrativeINR: Math.round(delta * prev.pilotScale.illustrativeRateINRPerKWh),
              consumptionHistory: nextHistory,
            };
            return updated;
          });
          if (updated) store.write({ ...prev, consumers: next });
          return updated;
        }
      );
    },

    /** POST /users */
    async createUser(draft) {
      return withFallback(
        () => callBackend(API_ENDPOINTS.users, { method: 'POST', body: draft }),
        () => {
          const prev = store.read();
          const id = `EMP-${String(prev.users.length + 1).padStart(3, '0')}`;
          const newUser = {
            id,
            employeeId: draft.employeeId || id,
            ...draft,
            status: 'Active',
          };
          store.write({ ...prev, users: [...prev.users, newUser] });
          return newUser;
        }
      );
    },

    /** PATCH /users/:id */
    async updateUser(userId, patch) {
      return withFallback(
        () => callBackend(API_ENDPOINTS.userById(userId), { method: 'PATCH', body: patch }),
        () => {
          const prev = store.read();
          let updated = null;
          const next = prev.users.map((u) => {
            if (u.id !== userId) return u;
            updated = { ...u, ...patch };
            return updated;
          });
          if (updated) store.write({ ...prev, users: next });
          return updated;
        }
      );
    },

    /** PUT /roles/:roleId/permissions */
    async updateRolePermission(roleId, permKey, value) {
      return withFallback(
        () =>
          callBackend(API_ENDPOINTS.rolePermissions(roleId), {
            method: 'PUT',
            body: { key: permKey, value },
          }),
        () => {
          const prev = store.read();
          const nextRolePermissions = {
            ...prev.rolePermissions,
            [roleId]: {
              ...prev.rolePermissions[roleId],
              [permKey]: value,
            },
          };
          store.write({ ...prev, rolePermissions: nextRolePermissions });
          return nextRolePermissions;
        }
      );
    },

    /** PUT /settings/sla */
    async updateSlaConfig(nextSla) {
      return withFallback(
        () => callBackend(API_ENDPOINTS.slaConfig, { method: 'PUT', body: nextSla }),
        () => {
          const prev = store.read();
          const saved = { ...nextSla, assumed: true };
          store.write({ ...prev, slaConfig: saved });
          return saved;
        }
      );
    },

    /** POST /reports/history */
    async recordExport(entry) {
      return withFallback(
        () => callBackend(API_ENDPOINTS.exportHistory, { method: 'POST', body: entry }),
        () => {
          const prev = store.read();
          store.write({
            ...prev,
            exportHistory: [entry, ...(prev.exportHistory || [])].slice(0, 20),
          });
          return entry;
        }
      );
    },

    /** POST /demo/reset */
    async resetDemoData() {
      return withFallback(
        () => callBackend(API_ENDPOINTS.resetDemo, { method: 'POST' }),
        () => store.reset()
      );
    },
  };
}

export const apiAdapter = createApiAdapter();
