// ============================================================================
// Single Source of Truth Calculations, Dual Closure State Machine,
// Override Validation, and Auto-Scaling Energy Formatters (kWh / MWh / GWh)
// ============================================================================

import { PILOT_SCALE, OFFICER_ROSTER } from '../../services/authorityDemoData.js';

/** Auto-scale kWh -> kWh / MWh / GWh by magnitude */
export function formatEnergy(kwh) {
  const num = Number(kwh) || 0;
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(2)} GWh`;
  }
  if (abs >= 1_000) {
    return `${(num / 1_000).toFixed(1)} MWh`;
  }
  return `${Math.round(num).toLocaleString('en-IN')} kWh`;
}

export function formatCompactKWh(kwh) {
  return formatEnergy(kwh);
}

export function formatINR(amount) {
  const num = Math.round(Number(amount) || 0);
  return `₹${new Intl.NumberFormat('en-IN').format(num)}`;
}

export function formatNumber(val) {
  return new Intl.NumberFormat('en-IN').format(Math.round(Number(val) || 0));
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(fullName = '') {
  return (
    String(fullName)
      .replace(/\(Demo\)/gi, '')
      .replace(/^Dr\.\s+/i, '')
      .replace(/\./g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'PM'
  );
}

export function toDateInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Pure Rule: "may exceed target time" (expectedHours > targetHours)
 * Labelled source = "rule"
 */
export function evaluateDeadlineInfo(complaint, slaConfig = { approachingHours: 4 }) {
  const now = Date.now();
  const dueMs = new Date(complaint.deadline).getTime();
  const hoursLeft = Number.isNaN(dueMs) ? 0 : (dueMs - now) / (1000 * 60 * 60);
  const approachingThreshold = Number(slaConfig?.approachingHours) || 4; // assumed 4h

  if (complaint.status === 'Resolved') {
    const resMs = complaint.resolutionDate ? new Date(complaint.resolutionDate).getTime() : now;
    const withinSLA = resMs <= dueMs;
    return {
      code: withinSLA ? 'resolved_on_time' : 'resolved_late',
      label: withinSLA ? 'Within target' : 'After target',
      tone: withinSLA ? 'green' : 'yellow',
      hoursLeft,
      isOverdue: false,
      isApproaching: false,
      isDueToday: false,
      isRisk: false,
      mayExceedTarget: false,
      source: 'rule',
    };
  }

  const targetHours = Number(complaint.targetHours) || slaConfig?.[complaint.priority] || 16;
  const expectedHours = Number(complaint.expectedHours) || targetHours * 0.7;
  const mayExceedTarget = expectedHours > targetHours || Boolean(complaint.mayExceedTarget);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const isDueToday = dueMs >= startOfToday.getTime() && dueMs <= endOfToday.getTime();
  const isOverdue = hoursLeft < 0;
  const isApproaching = !isOverdue && hoursLeft <= approachingThreshold;
  const isRisk = isOverdue || isApproaching || mayExceedTarget || complaint.priority === 'Critical';

  if (isOverdue) {
    return {
      code: 'overdue',
      label: `Overdue ${Math.abs(Math.round(hoursLeft))}h`,
      tone: 'red',
      hoursLeft,
      isOverdue: true,
      isApproaching: false,
      isDueToday,
      isRisk: true,
      mayExceedTarget: true,
      source: 'rule',
    };
  }

  if (mayExceedTarget) {
    return {
      code: 'may_exceed',
      label: 'may exceed target time',
      tone: complaint.priority === 'Critical' ? 'red' : 'yellow',
      hoursLeft,
      isOverdue: false,
      isApproaching: isApproaching,
      isDueToday,
      isRisk: true,
      mayExceedTarget: true,
      source: 'rule',
    };
  }

  if (isApproaching) {
    return {
      code: 'approaching',
      label: `Due in ${Math.max(1, Math.round(hoursLeft))}h`,
      tone: 'yellow',
      hoursLeft,
      isOverdue: false,
      isApproaching: true,
      isDueToday,
      isRisk: true,
      mayExceedTarget: false,
      source: 'rule',
    };
  }

  return {
    code: 'on_track',
    label: hoursLeft >= 24 ? `Due in ${Math.round(hoursLeft / 24)}d` : `Due in ${Math.max(1, Math.round(hoursLeft))}h`,
    tone: 'green',
    hoursLeft,
    isOverdue: false,
    isApproaching: false,
    isDueToday,
    isRisk: false,
    mayExceedTarget: false,
    source: 'rule',
  };
}

export function getStatusBucket(complaint, slaConfig) {
  if (complaint.status === 'Resolved') return 'green';
  if (complaint.status === 'Under Review') return 'yellow';
  const info = evaluateDeadlineInfo(complaint, slaConfig);
  if (
    info.isOverdue ||
    complaint.priority === 'Critical' ||
    complaint.prediction?.safetyLane ||
    complaint.isEmergency
  ) {
    return 'red';
  }
  return 'yellow';
}

/**
 * Dual-Closure State Machine (pure, unit-tested)
 * Statuses: Pending, Verified, Assigned, In Progress, Awaiting Confirmation, Resolved, Under Review
 * Resolved ONLY when both fieldWorkerConfirmed AND consumerConfirmed are true.
 */
export function applyFieldWorkDone(complaint, actorName = 'Field Worker (Demo)', note = '') {
  const nextConsumerConfirmed = Boolean(complaint.consumerConfirmed);
  const bothConfirmed = nextConsumerConfirmed === true;
  const nextStatus = bothConfirmed ? 'Resolved' : 'Awaiting Confirmation';
  const now = new Date().toISOString();

  return {
    ...complaint,
    fieldWorkerConfirmed: true,
    status: nextStatus,
    resolutionDate: bothConfirmed ? now : null,
    remarks: note || (bothConfirmed ? 'Confirmed by both field worker and consumer.' : 'Field work done — awaiting consumer Solved / Not fixed.'),
    history: [
      ...(complaint.history || []),
      {
        timestamp: now,
        action: 'Field Worker: Work done',
        actor: actorName,
        note: note || (bothConfirmed ? 'Both parties confirmed — marked Resolved.' : 'Waiting for consumer confirmation.'),
      },
    ],
  };
}

export function applyConsumerFeedback(complaint, outcome, actorName = 'Meter 001', note = '') {
  const now = new Date().toISOString();
  if (outcome === 'not_fixed') {
    return {
      ...complaint,
      consumerConfirmed: false,
      status: 'Under Review',
      resolutionDate: null,
      remarks: note || 'Consumer selected "Not fixed" — moved to Under Review for officer decision.',
      history: [
        ...(complaint.history || []),
        {
          timestamp: now,
          action: 'Consumer: Not fixed',
          actor: actorName,
          note: note || 'Escalated to Under Review (officer: accept, reopen, or reassign).',
        },
      ],
    };
  }

  // outcome === 'solved'
  const nextFieldConfirmed = Boolean(complaint.fieldWorkerConfirmed);
  const bothConfirmed = nextFieldConfirmed === true;
  const nextStatus = bothConfirmed ? 'Resolved' : 'Awaiting Confirmation';

  return {
    ...complaint,
    consumerConfirmed: true,
    status: nextStatus,
    resolutionDate: bothConfirmed ? now : null,
    remarks: note || (bothConfirmed ? 'Both field worker and consumer confirmed — Resolved.' : 'Consumer confirmed Solved — waiting for field worker "Work done".'),
    history: [
      ...(complaint.history || []),
      {
        timestamp: now,
        action: 'Consumer: Solved',
        actor: actorName,
        note: note || (bothConfirmed ? 'Dual confirmation complete — status set to Resolved.' : 'Awaiting field worker "Work done" confirmation.'),
      },
    ],
  };
}

export function applyOfficerReview(complaint, { action, assignedOfficerId, reason = '' }, actorName = 'Division Officer (Demo)') {
  const now = new Date().toISOString();
  const safeReason = String(reason || '').trim();

  if (action === 'accept') {
    return {
      ...complaint,
      status: 'Resolved',
      fieldWorkerConfirmed: true,
      consumerConfirmed: true,
      resolutionDate: now,
      remarks: safeReason || 'Officer accepted Under Review resolution.',
      history: [
        ...(complaint.history || []),
        {
          timestamp: now,
          action: 'Officer Review: Accepted & Closed',
          actor: actorName,
          note: safeReason || 'Accepted resolution after review.',
        },
      ],
    };
  }

  if (action === 'reassign') {
    const newOfficerId = assignedOfficerId || complaint.assignedOfficerId;
    const newOfficerName = OFFICER_ROSTER[newOfficerId] || complaint.assignedOfficer;
    return {
      ...complaint,
      status: 'Assigned',
      fieldWorkerConfirmed: false,
      consumerConfirmed: false,
      resolutionDate: null,
      assignedOfficerId: newOfficerId,
      assignedOfficer: newOfficerName,
      remarks: safeReason || `Reassigned to ${newOfficerName}.`,
      history: [
        ...(complaint.history || []),
        {
          timestamp: now,
          action: 'Officer Review: Reassigned',
          actor: actorName,
          note: `Reassigned to ${newOfficerName}${safeReason ? ` — ${safeReason}` : ''}`,
        },
      ],
    };
  }

  // Default: reopen
  return {
    ...complaint,
    status: 'In Progress',
    fieldWorkerConfirmed: false,
    consumerConfirmed: false,
    resolutionDate: null,
    remarks: safeReason || 'Reopened by officer for further inspection.',
    history: [
      ...(complaint.history || []),
      {
        timestamp: now,
        action: 'Officer Review: Reopened',
        actor: actorName,
        note: safeReason || 'Complaint reopened and sent back to In Progress.',
      },
    ],
  };
}

/**
 * Agent Override with REQUIRED reason & audit trail
 */
export function applyComplaintOverride(complaint, overridePayload, actorName = 'Agent (Demo)') {
  const reason = String(overridePayload?.reason || '').trim();
  if (!reason) {
    throw new Error('Override reason is required.');
  }

  const now = new Date().toISOString();
  const nextPred = {
    ...(complaint.prediction || {}),
    predictedType: overridePayload.predictedType ?? complaint.prediction?.predictedType ?? complaint.uiCategory,
    priorityTier: overridePayload.priority ?? complaint.priority,
    priority: overridePayload.priority ?? complaint.priority,
    assignedOffice: overridePayload.assignedOffice ?? complaint.prediction?.assignedOffice ?? complaint.subDivision,
    expectedHours:
      overridePayload.expectedHours != null
        ? Number(overridePayload.expectedHours)
        : complaint.expectedHours,
    source: 'rule',
  };

  const targetHours = Number(overridePayload.targetHours ?? complaint.targetHours) || 16;
  const mayExceedTarget = Number(nextPred.expectedHours) > targetHours;

  const entry = {
    timestamp: now,
    actor: actorName,
    previousType: complaint.prediction?.predictedType || complaint.uiCategory,
    newType: nextPred.predictedType,
    previousPriority: complaint.priority,
    newPriority: nextPred.priority,
    previousOffice: complaint.prediction?.assignedOffice || complaint.subDivision,
    newOffice: nextPred.assignedOffice,
    previousExpectedHours: complaint.expectedHours,
    newExpectedHours: nextPred.expectedHours,
    reason,
  };

  return {
    ...complaint,
    priority: nextPred.priority,
    expectedHours: nextPred.expectedHours,
    targetHours,
    mayExceedTarget,
    mayExceedSource: 'rule',
    prediction: {
      ...nextPred,
      mayExceedTarget,
      mayExceedSource: 'rule',
    },
    overrideHistory: [entry, ...(complaint.overrideHistory || [])],
    history: [
      ...(complaint.history || []),
      {
        timestamp: now,
        action: 'Agent Override Applied',
        actor: actorName,
        note: `${entry.newType} · ${entry.newPriority} · ${entry.newExpectedHours}h — Reason: ${reason}`,
      },
    ],
  };
}

/**
 * Single Source of Truth for Pilot Totals, Daily/Monthly/Annual Energy,
 * Evening Peak, Peak-to-Average Ratio, and Illustrative Bills.
 */
export function computePilotAggregates(divisions = [], consumers = [], profile24h = []) {
  const totalSmartMeters = divisions.reduce((s, d) => s + (Number(d.meterCount) || 0), 0) || PILOT_SCALE.totalSmartMeters;
  const dailyEnergyKWh = divisions.reduce((s, d) => s + (Number(d.dailyEnergyKWh) || 0), 0);
  const monthlyEnergyKWh = dailyEnergyKWh * 30;
  const yearlyEnergyKWh = dailyEnergyKWh * 365;

  const illustrativeDailyBillINR = Math.round(dailyEnergyKWh * PILOT_SCALE.illustrativeRateINRPerKWh);
  const illustrativeMonthlyBillINR = Math.round(monthlyEnergyKWh * PILOT_SCALE.illustrativeRateINRPerKWh);

  let peakDemandMW = 0;
  let peakTime = '19:30';
  let lowDemandMW = Infinity;
  let lowTime = '03:45';
  let avgDemandMW = 0;

  if (profile24h && profile24h.length) {
    let sumMW = 0;
    profile24h.forEach((pt) => {
      const mw = Number(pt.demandMW) || 0;
      sumMW += mw;
      if (mw > peakDemandMW) {
        peakDemandMW = mw;
        peakTime = pt.label;
      }
      if (mw < lowDemandMW) {
        lowDemandMW = mw;
        lowTime = pt.label;
      }
    });
    avgDemandMW = Number((sumMW / profile24h.length).toFixed(2));
  } else {
    peakDemandMW = PILOT_SCALE.targetEveningPeakMW;
    lowDemandMW = 1.24;
    avgDemandMW = Number((dailyEnergyKWh / 24000).toFixed(2));
  }

  const peakToAverageRatio = avgDemandMW > 0 ? Number((peakDemandMW / avgDemandMW).toFixed(2)) : 0;
  const totalSampledMeterKWh = consumers.reduce((s, c) => s + (Number(c.monthlyConsumptionKWh) || 0), 0);

  return {
    totalSmartMeters,
    divisionCount: divisions.length,
    dailyEnergyKWh,
    monthlyEnergyKWh,
    yearlyEnergyKWh,
    dailyEnergyMWh: Number((dailyEnergyKWh / 1000).toFixed(1)),
    peakDemandMW: Number(peakDemandMW.toFixed(2)),
    peakTime,
    lowDemandMW: lowDemandMW === Infinity ? 0 : Number(lowDemandMW.toFixed(2)),
    lowTime,
    avgDemandMW,
    peakToAverageRatio,
    illustrativeDailyBillINR,
    illustrativeMonthlyBillINR,
    totalSampledMeterKWh,
  };
}

export function calculateSummaryStats(consumers, complaints, divisions, slaConfig, profile24h = []) {
  const pilot = computePilotAggregates(divisions, consumers, profile24h);

  let resolved = 0;
  let pending = 0;
  let verified = 0;
  let assigned = 0;
  let inProgress = 0;
  let awaitingConfirmation = 0;
  let underReview = 0;
  let mayExceedCount = 0;
  let overdue = 0;
  let urgent = 0;
  let safetyLaneCount = 0;
  let resolvedWithinSLA = 0;

  complaints.forEach((cmp) => {
    if (cmp.status === 'Resolved') {
      resolved += 1;
      const d = evaluateDeadlineInfo(cmp, slaConfig);
      if (d.code === 'resolved_on_time') resolvedWithinSLA += 1;
    } else {
      if (cmp.status === 'Pending') pending += 1;
      if (cmp.status === 'Verified') verified += 1;
      if (cmp.status === 'Assigned') assigned += 1;
      if (cmp.status === 'In Progress') inProgress += 1;
      if (cmp.status === 'Awaiting Confirmation') awaitingConfirmation += 1;
      if (cmp.status === 'Under Review') underReview += 1;

      const d = evaluateDeadlineInfo(cmp, slaConfig);
      if (d.isOverdue) overdue += 1;
      if (d.mayExceedTarget) mayExceedCount += 1;
      if (getStatusBucket(cmp, slaConfig) === 'red') urgent += 1;
      if (cmp.prediction?.safetyLane || cmp.isEmergency) safetyLaneCount += 1;
    }
  });

  const activePendingTotal = complaints.length - resolved;
  const yellowBucket = complaints.filter((c) => getStatusBucket(c, slaConfig) === 'yellow').length;

  return {
    ...pilot,
    totalConsumers: pilot.totalSmartMeters,
    sampledConsumerCount: consumers.length,
    combinedConsumptionKWh: pilot.monthlyEnergyKWh,
    totalComplaints: complaints.length,
    solved: resolved,
    resolved,
    pending,
    verified,
    assigned,
    inProgress,
    awaitingConfirmation,
    underReview,
    activePendingTotal,
    deadlineRisk: mayExceedCount,
    mayExceedCount,
    overdue,
    urgent,
    urgentBucket: urgent,
    yellowBucket,
    safetyLaneCount,
    resolvedWithinSLA,
    resolutionRate: complaints.length ? Math.round((resolved / complaints.length) * 100) : 0,
    slaComplianceRate: resolved ? Math.round((resolvedWithinSLA / resolved) * 100) : 100,
  };
}

export function calculateDivisionStats(divisions, consumers, complaints, slaConfig) {
  const grandDailyKWh = divisions.reduce((s, d) => s + (Number(d.dailyEnergyKWh) || 0), 0) || 1;
  return divisions.map((div) => {
    const divConsumers = consumers.filter((c) => c.divisionId === div.id);
    const divComplaints = complaints.filter((c) => c.divisionId === div.id);
    const resolved = divComplaints.filter((c) => c.status === 'Resolved').length;
    const pending = divComplaints.length - resolved;
    const mayExceed = divComplaints.filter(
      (c) => c.status !== 'Resolved' && evaluateDeadlineInfo(c, slaConfig).mayExceedTarget
    ).length;

    const totalConsumptionKWh = div.dailyEnergyKWh * 30;
    const avgConsumptionKWh = div.meterCount ? Math.round(totalConsumptionKWh / div.meterCount) : 0;

    return {
      ...div,
      consumerCount: div.meterCount,
      sampledConsumers: divConsumers.length,
      totalComplaints: divComplaints.length,
      solvedComplaints: resolved,
      pendingComplaints: pending,
      deadlineRiskComplaints: mayExceed,
      totalConsumptionKWh,
      avgConsumptionKWh,
      illustrativeMonthlyBillINR: Math.round(totalConsumptionKWh * PILOT_SCALE.illustrativeRateINRPerKWh),
      contributionPct: Number(((div.dailyEnergyKWh / grandDailyKWh) * 100).toFixed(1)),
      resolutionRate: divComplaints.length ? Math.round((resolved / divComplaints.length) * 100) : 100,
    };
  });
}

export function getScaledSeries(period, divisions, profile24h = []) {
  const agg = computePilotAggregates(divisions, [], profile24h);
  const dailyKWh = agg.dailyEnergyKWh;
  const peakMW = agg.peakDemandMW;

  if (period === 'day') {
    // Sample every hour (4th 15-min slot) for crisp chart readability while reflecting exact 15-min peak
    const hourly = [];
    for (let h = 0; h < 24; h += 2) {
      const slice = profile24h.slice(h * 4, (h + 2) * 4);
      const valKWh = slice.length
        ? slice.reduce((s, p) => s + p.kwh, 0)
        : Math.round((dailyKWh / 12));
      const maxMW = slice.length
        ? Math.max(...slice.map((p) => p.demandMW))
        : Number((peakMW * 0.8).toFixed(2));
      hourly.push({
        label: `${String(h).padStart(2, '0')}:00`,
        value: Math.round(valKWh),
        prev: Math.round(valKWh * 0.96),
        demandMW: Number(maxMW.toFixed(2)),
      });
    }
    return { label: '24-Hour Profile (from 15-min telemetry)', unit: 'kWh', points: hourly };
  }

  if (period === 'week') {
    const factors = [1.01, 1.03, 1.04, 1.02, 1.05, 0.94, 0.91];
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return {
      label: 'Last 7 Days (Daily Totals)',
      unit: 'kWh',
      points: days.map((label, i) => ({
        label,
        value: Math.round(dailyKWh * factors[i]),
        prev: Math.round(dailyKWh * factors[i] * 0.97),
        demandMW: Number((peakMW * factors[i]).toFixed(2)),
      })),
    };
  }

  if (period === 'year') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const seasonal = [0.88, 0.85, 0.96, 1.08, 1.16, 1.14, 1.05, 1.03, 1.0, 1.02, 0.92, 0.91];
    return {
      label: '12-Month Pilot Profile (Estimated)',
      unit: 'kWh',
      points: months.map((label, i) => ({
        label,
        value: Math.round(dailyKWh * 30 * seasonal[i]),
        prev: Math.round(dailyKWh * 30 * seasonal[i] * 0.96),
        demandMW: Number((peakMW * seasonal[i]).toFixed(2)),
      })),
    };
  }

  // Month (4 weeks)
  const wFactors = [0.98, 1.01, 1.03, 0.98];
  return {
    label: 'Current Month (Weekly Roll-Up)',
    unit: 'kWh',
    points: ['Week 1', 'Week 2', 'Week 3', 'Week 4'].map((label, i) => ({
      label,
      value: Math.round(dailyKWh * 7.5 * wFactors[i]),
      prev: Math.round(dailyKWh * 7.5 * wFactors[i] * 0.96),
      demandMW: Number((peakMW * wFactors[i]).toFixed(2)),
    })),
  };
}
