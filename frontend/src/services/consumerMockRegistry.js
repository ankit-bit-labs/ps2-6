// =========================================================================
// CANONICAL MOCK REGISTRY — SINGLE SOURCE OF TRUTH FOR ALL ENTITY IDs
// Shared across Home, Consumption, Smart Meter, Complaints, Agent & Field views.
// =========================================================================

export const DIVISIONS = [
  {
    id: 'DIV-BBSR-01',
    name: 'Bhubaneswar Central Division',
    officeName: 'Saheed Nagar Section Office',
    region: 'Central Zone',
    emergencyDesk: '1800-000-0191 (Demo)',
  },
  {
    id: 'DIV-BBSR-02',
    name: 'Bhubaneswar North Division',
    officeName: 'Chandrasekharpur Section Office',
    region: 'North Zone',
    emergencyDesk: '1800-000-0192 (Demo)',
  },
  {
    id: 'DIV-CTC-01',
    name: 'Cuttack East Division',
    officeName: 'Badambadi Section Office',
    region: 'East Zone',
    emergencyDesk: '1800-000-0193 (Demo)',
  },
];

export const TRANSFORMERS = [
  {
    id: 'DTR-101',
    divisionId: 'DIV-BBSR-01',
    label: 'DTR-101 · Saheed Nagar Feeder-A',
    capacityKva: 250,
    loadPct: 74,
  },
  {
    id: 'DTR-102',
    divisionId: 'DIV-BBSR-01',
    label: 'DTR-102 · Vanivihar Feeder-B',
    capacityKva: 100,
    loadPct: 68,
  },
  {
    id: 'DTR-204',
    divisionId: 'DIV-BBSR-02',
    label: 'DTR-204 · Patia Feeder-C',
    capacityKva: 250,
    loadPct: 81,
  },
  {
    id: 'DTR-308',
    divisionId: 'DIV-CTC-01',
    label: 'DTR-308 · Link Road Feeder-D',
    capacityKva: 160,
    loadPct: 62,
  },
];

export const EMPLOYEES = [
  {
    id: 'EMP-201',
    name: 'Priya Nayak',
    role: 'agent',
    title: 'Senior Triage Agent',
    divisionId: 'DIV-BBSR-01',
  },
  {
    id: 'EMP-202',
    name: 'Subham Das',
    role: 'field_worker',
    title: 'Field Lineman',
    divisionId: 'DIV-BBSR-01',
  },
  {
    id: 'EMP-203',
    name: 'Rajesh Behera',
    role: 'field_worker',
    title: 'Senior Technician',
    divisionId: 'DIV-BBSR-02',
  },
  {
    id: 'EMP-204',
    name: 'Ananya Panda',
    role: 'field_worker',
    title: 'Emergency Response Lead',
    divisionId: 'DIV-CTC-01',
  },
];

export const CONSUMERS = [
  {
    id: 'CON-1001',
    fullName: 'Arjun Kumar Mohanty',
    consumerId: 'CON-1001',
    connectionNumber: 'CONN-7741-9082',
    divisionId: 'DIV-BBSR-01',
    transformerId: 'DTR-101',
    provider: 'Sample Regional Power Utility (Demo)',
    email: 'arjun.mohanty@example.com',
    mobile: '+91 98765 43210',
    address: 'Plot 42, Saheed Nagar, Bhubaneswar, Odisha 751007',
    status: 'Active',
    memberSince: '2021-04-12',
    tariffCategory: 'LT-Domestic',
    tariffPlan: 'LT-Domestic (Single Phase)',
    segmentId: 'SEG-2',
    passwordUpdatedAt: '2026-09-18',
  },
  {
    id: 'CON-1002',
    fullName: 'Meera Patnaik',
    consumerId: 'CON-1002',
    connectionNumber: 'CONN-7741-9114',
    divisionId: 'DIV-BBSR-01',
    transformerId: 'DTR-102',
    provider: 'Sample Regional Power Utility (Demo)',
    email: 'meera.patnaik@example.com',
    mobile: '+91 98765 44102',
    address: 'Shop 11, Vanivihar Market, Bhubaneswar, Odisha 751004',
    status: 'Active',
    memberSince: '2020-08-05',
    tariffCategory: 'LT-Commercial',
    tariffPlan: 'LT-Commercial (Three Phase)',
    segmentId: 'SEG-3',
    passwordUpdatedAt: '2026-10-02',
  },
  {
    id: 'CON-1003',
    fullName: 'Bikash Rout',
    consumerId: 'CON-1003',
    connectionNumber: 'CONN-8820-3309',
    divisionId: 'DIV-BBSR-02',
    transformerId: 'DTR-204',
    provider: 'Sample Regional Power Utility (Demo)',
    email: 'bikash.rout@example.com',
    mobile: '+91 98765 55901',
    address: 'Block C-18, Patia, Bhubaneswar, Odisha 751024',
    status: 'Active',
    memberSince: '2022-01-20',
    tariffCategory: 'LT-Domestic',
    tariffPlan: 'LT-Domestic (Three Phase)',
    segmentId: 'SEG-5',
    passwordUpdatedAt: '2026-11-11',
  },
];

export const COMPLAINT_CHANNELS = [
  'Web Portal',
  'Mobile App',
  'Call Center',
  'Walk-in Desk',
  'SMS',
];

export const TARIFF_CATEGORIES = [
  'LT-Domestic',
  'LT-Commercial',
  'LT-Agricultural',
  'HT-Industrial',
  'Public Lighting',
];

export const INITIAL_CANONICAL_METER = {
  consumerId: 'CON-1001',
  transformerId: 'DTR-101',
  divisionId: 'DIV-BBSR-01',
  previousReading: 14820,
  currentReading: 15112,
  lastReadingDate: '2026-11-18',
  currentReadingDate: '2026-12-18',
  history: [
    { date: '2026-09-18', reading: 14245, units: 268 },
    { date: '2026-10-18', reading: 14536, units: 291 },
    { date: '2026-11-18', reading: 14820, units: 284 },
    { date: '2026-12-18', reading: 15112, units: 292 },
  ],
};

export const INITIAL_CANONICAL_NOTIFICATIONS = [
  {
    id: 'NTF-101',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'bills',
    severity: 'urgent',
    title: 'Your electricity bill has been generated',
    message:
      'Sample statement for CON-1001 (Nov 18 – Dec 18, 2026 · 292 kWh) is ready for review. Due date: Dec 30, 2026.',
    timestamp: '2026-12-19T09:15:00',
    read: false,
  },
  {
    id: 'NTF-102',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'important',
    severity: 'warning',
    title: 'Evening peak load alert on DTR-101',
    message:
      'Smart meter 15-min profile shows usage peaked between 19:00 and 21:30 (+2.8% monthly). Shift heavy appliances off-peak.',
    timestamp: '2026-12-18T16:40:00',
    read: false,
  },
  {
    id: 'NTF-103',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'maintenance',
    severity: 'urgent',
    title: 'Scheduled maintenance for DTR-101 feeder',
    message:
      'Planned inspection by DIV-BBSR-01 on Dec 23, 2026 between 10:00 AM and 12:30 PM (demo schedule).',
    timestamp: '2026-12-17T11:20:00',
    read: false,
  },
  {
    id: 'NTF-104',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'meter',
    severity: 'normal',
    title: 'Your meter reading has been successfully updated',
    message:
      'Sample reading 15,112 kWh recorded on Dec 18, 2026 for CON-1001. Calculated consumption: 292 kWh.',
    timestamp: '2026-12-16T08:05:00',
    read: true,
  },
  {
    id: 'NTF-105',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'announcements',
    severity: 'normal',
    title: 'Rooftop solar & ToD tariff awareness',
    message:
      'Demo announcement: Explore Time-of-Day shifting guidelines and rooftop solar subsidies for LT-Domestic consumers.',
    timestamp: '2026-12-12T14:00:00',
    read: true,
  },
];

// Deterministic triage prediction engine (runs inside apiAdapter on submit / re-eval)
export function computeComplaintTriage(complaint) {
  const division = DIVISIONS.find((d) => d.id === complaint.divisionId) || DIVISIONS[0];
  const assignedWorker =
    EMPLOYEES.find((e) => e.role === 'field_worker' && e.divisionId === division.id) ||
    EMPLOYEES.find((e) => e.role === 'field_worker');

  if (complaint.isFallenWire || complaint.category === 'fallenWire') {
    return {
      predictedType: 'Live Wire / Public Safety Hazard',
      confidence: 98,
      officeId: division.id,
      officeName: `${division.id} · ${division.officeName}`,
      transformerId: complaint.transformerId || 'DTR-101',
      assignedEmployeeId: assignedWorker?.id || 'EMP-202',
      resolutionHours: 1,
      resolutionTimeLabel: '1 hr (Emergency SLA)',
      breachRisk: 'High',
      breachRiskPct: 86,
      priority: 'P1 - Critical',
      reason:
        'Urgent "Fallen wire" safety flag triggered immediate emergency routing to nearest division crew.',
      overridden: false,
      overrideNote: '',
      overriddenBy: null,
      overriddenAt: null,
    };
  }

  const map = {
    powerOutage: {
      predictedType: 'Feeder / Supply Interruption',
      confidence: 92,
      resolutionHours: 4,
      resolutionTimeLabel: '4 hrs',
      breachRisk: 'High',
      breachRiskPct: 72,
      priority: 'P1 - Critical',
      reason: `Outage report linked to ${complaint.transformerId || 'DTR-101'} matches active load-balancing window.`,
    },
    voltageFluctuation: {
      predictedType: 'DTR Voltage Regulation Dip',
      confidence: 88,
      resolutionHours: 12,
      resolutionTimeLabel: '12 hrs',
      breachRisk: 'Medium',
      breachRiskPct: 54,
      priority: 'P2 - High',
      reason: `Evening peak loading on ${complaint.transformerId || 'DTR-101'} correlates with reported low-voltage dips.`,
    },
    meterNotWorking: {
      predictedType: 'Smart / Digital Meter Fault',
      confidence: 90,
      resolutionHours: 24,
      resolutionTimeLabel: '24 hrs',
      breachRisk: 'Low',
      breachRiskPct: 28,
      priority: 'P3 - Normal',
      reason: `Category matches display/pulse fault pattern for ${complaint.tariffCategory || 'LT-Domestic'} meters.`,
    },
    incorrectReading: {
      predictedType: 'Billing / Meter Reading Audit',
      confidence: 84,
      resolutionHours: 36,
      resolutionTimeLabel: '36 hrs',
      breachRisk: 'Low',
      breachRiskPct: 22,
      priority: 'P3 - Normal',
      reason: `Variance check queued against last 3 monthly cycles for ${complaint.consumerId || 'CON-1001'}.`,
    },
    billIssue: {
      predictedType: 'Tariff Slab / Invoice Dispute',
      confidence: 86,
      resolutionHours: 48,
      resolutionTimeLabel: '48 hrs',
      breachRisk: 'Low',
      breachRiskPct: 19,
      priority: 'P4 - Low',
      reason: `Standard billing desk verification under ${complaint.tariffCategory || 'LT-Domestic'} slab rules.`,
    },
    connectionProblem: {
      predictedType: 'Service Drop / Terminal Issue',
      confidence: 82,
      resolutionHours: 16,
      resolutionTimeLabel: '16 hrs',
      breachRisk: 'Medium',
      breachRiskPct: 47,
      priority: 'P2 - High',
      reason: `Loose terminal or service-line fault suspected near ${complaint.location || division.officeName}.`,
    },
  };

  const preset = map[complaint.category] || {
    predictedType: 'General Consumer Service Request',
    confidence: 74,
    resolutionHours: 48,
    resolutionTimeLabel: '48 hrs',
    breachRisk: 'Low',
    breachRiskPct: 18,
    priority: 'P4 - Low',
    reason: 'Routed to general division desk based on selected channel and category.',
  };

  return {
    ...preset,
    officeId: division.id,
    officeName: `${division.id} · ${division.officeName}`,
    transformerId: complaint.transformerId || 'DTR-101',
    assignedEmployeeId: assignedWorker?.id || 'EMP-202',
    overridden: false,
    overrideNote: '',
    overriddenBy: null,
    overriddenAt: null,
  };
}

export const INITIAL_CANONICAL_COMPLAINTS = [
  {
    id: 'CMP-2026-1001',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    transformerId: 'DTR-101',
    assignedEmployeeId: 'EMP-202',
    channel: 'Web Portal',
    category: 'voltageFluctuation',
    isFallenWire: false,
    location: 'Plot 42, Saheed Nagar, near Feeder-A pole #14',
    tariffCategory: 'LT-Domestic',
    subject: 'Evening voltage dips between 7:30 PM and 8:15 PM',
    description:
      'Observed noticeable dimming of lights and AC compressor tripping on DTR-101 during evening peak hours.',
    submittedDate: '2026-12-18',
    status: 'progress',
    workerMarkedDone: false,
    workerDoneAt: null,
    workerDoneBy: null,
    consumerConfirmed: false,
    consumerConfirmedAt: null,
    reopenCount: 0,
    attachmentName: null,
    attachmentPreview: null,
    triage: computeComplaintTriage({
      consumerId: 'CON-1001',
      divisionId: 'DIV-BBSR-01',
      transformerId: 'DTR-101',
      category: 'voltageFluctuation',
      tariffCategory: 'LT-Domestic',
      location: 'Plot 42, Saheed Nagar',
    }),
    updates: [
      { date: '2026-12-18', actor: 'CON-1001', note: 'Complaint submitted via Web Portal.' },
      { date: '2026-12-18', actor: 'EMP-201', note: 'Triage assigned to DIV-BBSR-01 · DTR-101 crew (EMP-202).' },
      { date: '2026-12-19', actor: 'EMP-202', note: 'Peak-hour voltage logging initiated at pole #14.' },
    ],
  },
  {
    id: 'CMP-2026-1002',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    transformerId: 'DTR-101',
    assignedEmployeeId: 'EMP-202',
    channel: 'Mobile App',
    category: 'incorrectReading',
    isFallenWire: false,
    location: 'Plot 42, Saheed Nagar, Bhubaneswar',
    tariffCategory: 'LT-Domestic',
    subject: 'Verify November meter reading entry (14,820 kWh)',
    description:
      'Requested verification of the November cycle reading before invoice generation.',
    submittedDate: '2026-11-22',
    status: 'resolved',
    workerMarkedDone: true,
    workerDoneAt: '2026-11-24',
    workerDoneBy: 'EMP-202',
    consumerConfirmed: true,
    consumerConfirmedAt: '2026-11-24',
    reopenCount: 0,
    attachmentName: null,
    attachmentPreview: null,
    triage: computeComplaintTriage({
      consumerId: 'CON-1001',
      divisionId: 'DIV-BBSR-01',
      transformerId: 'DTR-101',
      category: 'incorrectReading',
      tariffCategory: 'LT-Domestic',
      location: 'Plot 42, Saheed Nagar',
    }),
    updates: [
      { date: '2026-11-22', actor: 'CON-1001', note: 'Submitted reading audit request.' },
      { date: '2026-11-24', actor: 'EMP-202', note: 'Work done: meter photo matched 14,820 kWh.' },
      { date: '2026-11-24', actor: 'CON-1001', note: 'Consumer confirmed Solved. Ticket Resolved.' },
    ],
  },
  {
    id: 'CMP-2026-1003',
    consumerId: 'CON-1002',
    divisionId: 'DIV-BBSR-01',
    transformerId: 'DTR-102',
    assignedEmployeeId: 'EMP-202',
    channel: 'Call Center',
    category: 'fallenWire',
    isFallenWire: true,
    location: 'Vanivihar Market Lane 2, near DTR-102',
    tariffCategory: 'LT-Commercial',
    subject: 'Low-hanging fallen service wire near market corner',
    description:
      'Insulation stripped on a sagging wire after wind gust; area cordoned off by shopkeepers. Worker completed repair—awaiting consumer confirmation.',
    submittedDate: '2026-12-20',
    status: 'awaiting_consumer',
    workerMarkedDone: true,
    workerDoneAt: '2026-12-20',
    workerDoneBy: 'EMP-202',
    consumerConfirmed: false,
    consumerConfirmedAt: null,
    reopenCount: 0,
    attachmentName: null,
    attachmentPreview: null,
    triage: computeComplaintTriage({
      consumerId: 'CON-1002',
      divisionId: 'DIV-BBSR-01',
      transformerId: 'DTR-102',
      category: 'fallenWire',
      isFallenWire: true,
      tariffCategory: 'LT-Commercial',
      location: 'Vanivihar Market Lane 2',
    }),
    updates: [
      { date: '2026-12-20', actor: 'CON-1002', note: 'URGENT Fallen wire reported via Call Center.' },
      { date: '2026-12-20', actor: 'EMP-201', note: 'P1 Critical emergency dispatch to EMP-202 (1 hr SLA).' },
      { date: '2026-12-20', actor: 'EMP-202', note: 'Work done: isolated feeder, replaced service wire and secured span. Awaiting consumer confirmation.' },
    ],
  },
];

// =========================================================================
// SMART METER 15-MINUTE INTERVAL DATA & 5 CONSUMER SEGMENTS
// =========================================================================

export const CONSUMER_SEGMENTS = [
  {
    id: 'SEG-1',
    name: 'Off-Peak / Night-Owl Savers',
    sharePct: 16,
    avgPar: 1.48,
    typicalPeak: '22:30 – 00:30',
    description: 'Shift laundry, EV charging, and heating outside grid peak hours.',
  },
  {
    id: 'SEG-2',
    name: 'Evening Peak Families',
    sharePct: 31,
    avgPar: 2.34,
    typicalPeak: '18:30 – 21:45',
    description: 'Strong evening AC, cooking, and lighting demand after work hours.',
  },
  {
    id: 'SEG-3',
    name: 'Daytime Home-Office / Solar Ready',
    sharePct: 21,
    avgPar: 1.72,
    typicalPeak: '10:30 – 15:30',
    description: 'Steady midday load matching rooftop solar generation windows.',
  },
  {
    id: 'SEG-4',
    name: 'Steady Baseload Households',
    sharePct: 19,
    avgPar: 1.29,
    typicalPeak: 'Balanced (No sharp spike)',
    description: 'Consistent 24-hour refrigerator/fan load with minimal spikes.',
  },
  {
    id: 'SEG-5',
    name: 'Heavy Cooling / High-Load Consumers',
    sharePct: 13,
    avgPar: 2.86,
    typicalPeak: '14:00 – 17:00 & 19:00 – 23:00',
    description: 'Multi-unit AC or commercial equipment driving steep peaks.',
  },
];

/**
 * Generates deterministic 96 x 15-minute smart meter intervals (00:00 → 23:45)
 * for the given consumer & transformer. Values are kWh consumed in each 15-min block.
 * Demand in kW = kWh * 4.
 */
export function buildSmartMeter15MinSeries(consumerId = 'CON-1001') {
  const scale = consumerId === 'CON-1002' ? 1.35 : consumerId === 'CON-1003' ? 1.55 : 1.0;
  const slots = [];

  for (let i = 0; i < 96; i++) {
    const hour = Math.floor(i / 4);
    const min = (i % 4) * 15;
    const label = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    const t = hour + min / 60;

    // Realistic Evening Peak Family curve with deterministic harmonic ripple
    let kw = 0.42; // night baseload
    if (t >= 6 && t < 9) {
      kw += 0.95 * Math.sin(((t - 6) / 3) * Math.PI); // morning geyser/kitchen
    }
    if (t >= 9 && t < 17) {
      kw += 0.36 + 0.16 * Math.sin(((t - 9) / 8) * Math.PI); // daytime fans/laptop
    }
    if (t >= 17 && t < 23) {
      kw += 1.65 * Math.pow(Math.sin(((t - 17) / 6) * Math.PI), 1.35); // evening peak surge
    }
    if (t >= 19 && t <= 21.5) {
      kw += 0.48 * Math.sin(((t - 19) / 2.5) * Math.PI); // AC + dinner overlap
    }

    // Small deterministic fluctuation so bars/lines feel authentic
    const ripple = 0.06 * Math.sin(i * 1.7) + 0.04 * Math.cos(i * 0.9);
    const demandKw = Math.max(0.28, Number(((kw + ripple) * scale).toFixed(2)));
    const units = Number((demandKw / 4).toFixed(3)); // kWh per 15-min interval

    slots.push({
      index: i,
      label,
      units,
      demandKw,
      isPeak: demandKw >= 1.75 * scale,
    });
  }

  return slots;
}

export function analyzeSmartMeterSeries(series, activeSegmentId = 'SEG-2') {
  const totalKwh = Number(series.reduce((sum, s) => sum + s.units, 0).toFixed(2));
  const avgKw = series.reduce((sum, s) => sum + s.demandKw, 0) / Math.max(series.length, 1);
  const peakSlot = series.reduce((best, s) => (s.demandKw > best.demandKw ? s : best), series[0]);
  const par = Number((peakSlot.demandKw / Math.max(avgKw, 0.01)).toFixed(2));

  // Identify top peak time windows (contiguous blocks above 82% of peak kW)
  const threshold = peakSlot.demandKw * 0.78;
  const peakWindows = [];
  let start = null;
  let winPeak = 0;
  let winSum = 0;
  let winCount = 0;

  for (let i = 0; i < series.length; i++) {
    const s = series[i];
    if (s.demandKw >= threshold) {
      if (start === null) {
        start = s.label;
        winPeak = s.demandKw;
        winSum = s.units;
        winCount = 1;
      } else {
        winPeak = Math.max(winPeak, s.demandKw);
        winSum += s.units;
        winCount += 1;
      }
    } else if (start !== null) {
      peakWindows.push({
        range: `${start} – ${series[i - 1].label}`,
        peakKw: Number(winPeak.toFixed(2)),
        totalKwh: Number(winSum.toFixed(2)),
        intervals: winCount,
      });
      start = null;
    }
  }
  if (start !== null) {
    peakWindows.push({
      range: `${start} – ${series[series.length - 1].label}`,
      peakKw: Number(winPeak.toFixed(2)),
      totalKwh: Number(winSum.toFixed(2)),
      intervals: winCount,
    });
  }

  // Morning secondary window fallback so Peak Times always lists clear context
  const morningSlot = series
    .filter((s) => s.index >= 24 && s.index <= 36)
    .reduce((best, s) => (s.demandKw > best.demandKw ? s : best), series[24]);

  const segments = CONSUMER_SEGMENTS.map((seg) => ({
    ...seg,
    isCurrent: seg.id === activeSegmentId,
  }));

  const recommendations = [
    {
      id: 'REC-1',
      title: `Shift high-wattage loads outside ${peakWindows[0]?.range || '18:30 – 21:30'}`,
      detail: `Your Peak-to-Average Ratio is ${par}. Running water heaters, irons, and washing machines after 22:00 can flatten your curve and lower feeder stress on DTR-101.`,
      savings: 'Est. 18–26 kWh / month (~₹115–₹160)',
      priority: 'High Impact',
    },
    {
      id: 'REC-2',
      title: 'Pre-cool rooms before 18:15 and raise AC setpoint by 1°C',
      detail: `Evening AC overlap pushes peak demand to ${peakSlot.demandKw.toFixed(2)} kW at ${peakSlot.label}. Moving the thermostat from 23°C to 24°C reduces peak compressor cycling.`,
      savings: 'Est. 14–20 kWh / month (~₹85–₹125)',
      priority: 'Medium Impact',
    },
    {
      id: 'REC-3',
      title: 'Stagger morning kitchen & geyser appliances',
      detail: `Secondary morning spike hits ${morningSlot.demandKw.toFixed(2)} kW at ${morningSlot.label}. Staggering loads by 15 minutes lowers simultaneous peak draw.`,
      savings: 'Improves PAR by ~0.22',
      priority: 'Quick Win',
    },
  ];

  return {
    totalKwh,
    avgKw: Number(avgKw.toFixed(2)),
    peakSlot,
    par,
    peakWindows,
    morningPeak: morningSlot,
    segments,
    recommendations,
    activeSegment: segments.find((s) => s.isCurrent) || segments[1],
  };
}
