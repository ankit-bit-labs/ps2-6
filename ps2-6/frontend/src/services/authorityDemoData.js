// ============================================================================
// PILOT-SCALE DEMO DATA — Odisha Smart Meter Pilot (1,091 Smart Meters)
// All names, phones, emails, addresses, and coordinates are strictly fictional
// and marked (Demo). Real consumers appear ONLY as aliases ("Meter 001").
// Zero real-looking phone numbers or email domains.
// Zero "theft" or "fraud" terminology — uses "needs investigation" / "Check meter".
// ============================================================================

export const PILOT_SCALE = {
  totalSmartMeters: 1091,
  targetDailyMWh: 46.6,
  targetEveningPeakMW: 2.5,
  illustrativeRateINRPerKWh: 6.3, // Illustrative tariff rate (₹)
  circleName: 'Bhubaneswar Circle (Demo)',
};

export const ROLE_DEFINITIONS = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    description: 'Full portal access including user accounts, role permissions, overrides, and exports.',
  },
  {
    id: 'higher_authority',
    name: 'Higher Authority',
    description: 'Pilot-wide smart meter analytics, divisions, complaints, overrides, and alias exports.',
  },
  {
    id: 'division_officer',
    name: 'Division Officer',
    description: 'Division-scoped monitoring, Under Review decisions (accept/reopen/reassign), and exports.',
  },
  {
    id: 'complaint_officer',
    name: 'Agent / Complaint Officer',
    description: 'Triage complaints, inspect model estimates, override with reason, and review clusters.',
  },
  {
    id: 'field_worker',
    name: 'Field Worker',
    description: 'Assigned jobs view to confirm restoration using "Work done".',
  },
  {
    id: 'consumer',
    name: 'Consumer (Alias View)',
    description: 'Submit complaints, trigger Emergency safety lane, and confirm "Solved" or "Not fixed".',
  },
];

export const PERMISSION_KEYS = [
  { key: 'viewAllDivisions', label: 'Access all divisions' },
  { key: 'viewAnalytics', label: 'View consumption & smart meter analytics' },
  { key: 'viewMap', label: 'View Odisha demo monitoring map' },
  { key: 'submitComplaints', label: 'Submit consumer complaints / Emergency' },
  { key: 'manageComplaints', label: 'Triage, assign & review complaints' },
  { key: 'overridePredictions', label: 'Override model estimates (reason required)' },
  { key: 'fieldWorkDone', label: 'Mark field jobs as Work done' },
  { key: 'consumerConfirm', label: 'Confirm Solved / Not fixed' },
  { key: 'manageConsumers', label: 'Add/edit aliased meter records' },
  { key: 'exportReports', label: 'Export CSV / Excel (aliases only)' },
  { key: 'manageUsers', label: 'Manage users, roles & permissions' },
];

export const DEFAULT_ROLE_PERMISSIONS = {
  super_admin: {
    viewAllDivisions: true,
    viewAnalytics: true,
    viewMap: true,
    submitComplaints: true,
    manageComplaints: true,
    overridePredictions: true,
    fieldWorkDone: true,
    consumerConfirm: true,
    manageConsumers: true,
    exportReports: true,
    manageUsers: true,
  },
  higher_authority: {
    viewAllDivisions: true,
    viewAnalytics: true,
    viewMap: true,
    submitComplaints: true,
    manageComplaints: true,
    overridePredictions: true,
    fieldWorkDone: false,
    consumerConfirm: false,
    manageConsumers: false,
    exportReports: true,
    manageUsers: false,
  },
  division_officer: {
    viewAllDivisions: false,
    viewAnalytics: true,
    viewMap: true,
    submitComplaints: true,
    manageComplaints: true,
    overridePredictions: true,
    fieldWorkDone: false,
    consumerConfirm: false,
    manageConsumers: true,
    exportReports: true,
    manageUsers: false,
  },
  complaint_officer: {
    viewAllDivisions: true,
    viewAnalytics: true,
    viewMap: true,
    submitComplaints: true,
    manageComplaints: true,
    overridePredictions: true,
    fieldWorkDone: false,
    consumerConfirm: false,
    manageConsumers: false,
    exportReports: true,
    manageUsers: false,
  },
  field_worker: {
    viewAllDivisions: false,
    viewAnalytics: false,
    viewMap: true,
    submitComplaints: false,
    manageComplaints: false,
    overridePredictions: false,
    fieldWorkDone: true,
    consumerConfirm: false,
    manageConsumers: false,
    exportReports: false,
    manageUsers: false,
  },
  consumer: {
    viewAllDivisions: false,
    viewAnalytics: false,
    viewMap: false,
    submitComplaints: true,
    manageComplaints: false,
    overridePredictions: false,
    fieldWorkDone: false,
    consumerConfirm: true,
    manageConsumers: false,
    exportReports: false,
    manageUsers: false,
  },
};

export const DEFAULT_SLA_CONFIG = {
  approachingHours: 4, // Marked as "assumed"
  assumed: true,
  Critical: 2,
  High: 6,
  Medium: 16,
  Low: 36,
};

// Existing 10 consumer UI categories
export const COMPLAINT_CATEGORIES = [
  'No Supply / Outage',
  'Voltage Fluctuation',
  'Transformer Failure',
  'Meter Fault',
  'Billing Issue',
  'Overhead Line / Pole',
  'Streetlight Fault',
  'New Connection',
  'Load Enhancement',
  'Fallen Wire / Safety Danger',
];

export const COMPLAINT_STATUSES = [
  'Pending',
  'Verified',
  'Assigned',
  'In Progress',
  'Awaiting Confirmation',
  'Resolved',
  'Under Review',
];

export const CRITICAL_FACILITY_OPTIONS = [
  'None',
  'Hospital (Demo Registry)',
  'Water Pumping Station (Demo Registry)',
];

// 5 divisions (<= 5 divisions as specified) — Odisha demo coordinates
export const INITIAL_DIVISIONS = [
  {
    id: 'DIV-01',
    code: 'BBSR-N',
    name: 'Bhubaneswar North (Demo)',
    circle: 'Bhubaneswar Circle (Demo)',
    subDivision: 'Patia Sub-Division (Demo)',
    section: 'InfoCity Section (Demo)',
    areaType: 'Urban',
    meterCount: 248,
    dailyEnergyKWh: 10840,
    capacityMW: 0.72,
    officers: ['EMP-003', 'EMP-004'],
    mapPolygon: '110,80 350,65 375,210 130,225',
    labelPos: { x: 245, y: 145 },
    demoCoords: { lat: 20.3555, lng: 85.8189 },
    sampleZone: 'Demo Zone A · Odisha North Grid',
  },
  {
    id: 'DIV-02',
    code: 'BBSR-C',
    name: 'Bhubaneswar Central (Demo)',
    circle: 'Bhubaneswar Circle (Demo)',
    subDivision: 'Saheed Nagar Sub-Division (Demo)',
    section: 'Master Canteen Section (Demo)',
    areaType: 'Urban',
    meterCount: 236,
    dailyEnergyKWh: 10420,
    capacityMW: 0.68,
    officers: ['EMP-005', 'EMP-006'],
    mapPolygon: '365,65 615,82 592,232 385,210',
    labelPos: { x: 492, y: 148 },
    demoCoords: { lat: 20.2961, lng: 85.8245 },
    sampleZone: 'Demo Zone B · Odisha Central Hub',
  },
  {
    id: 'DIV-03',
    code: 'CTC-E',
    name: 'Cuttack East (Demo)',
    circle: 'Bhubaneswar Circle (Demo)',
    subDivision: 'Link Road Sub-Division (Demo)',
    section: 'Badambadi Section (Demo)',
    areaType: 'Urban',
    meterCount: 224,
    dailyEnergyKWh: 9850,
    capacityMW: 0.65,
    officers: ['EMP-007', 'EMP-008'],
    mapPolygon: '628,88 830,130 805,345 602,310 598,238',
    labelPos: { x: 718, y: 215 },
    demoCoords: { lat: 20.4625, lng: 85.8828 },
    sampleZone: 'Demo Zone C · Cuttack Feeder',
  },
  {
    id: 'DIV-04',
    code: 'KHR-W',
    name: 'Khordha West (Demo)',
    circle: 'Bhubaneswar Circle (Demo)',
    subDivision: 'Jatni Sub-Division (Demo)',
    section: 'Khordha Rural Section (Demo)',
    areaType: 'Rural',
    meterCount: 198,
    dailyEnergyKWh: 8140,
    capacityMW: 0.56,
    officers: ['EMP-009', 'EMP-010'],
    mapPolygon: '125,240 375,222 365,435 145,450',
    labelPos: { x: 255, y: 340 },
    demoCoords: { lat: 20.1822, lng: 85.6164 },
    sampleZone: 'Demo Zone D · Khordha Rural Feeder',
  },
  {
    id: 'DIV-05',
    code: 'PRI-S',
    name: 'Puri Coastal (Demo)',
    circle: 'Bhubaneswar Circle (Demo)',
    subDivision: 'Grand Road Sub-Division (Demo)',
    section: 'Puri South Section (Demo)',
    areaType: 'Semi-Urban',
    meterCount: 185,
    dailyEnergyKWh: 7350,
    capacityMW: 0.51,
    officers: ['EMP-011', 'EMP-012'],
    mapPolygon: '382,226 594,242 588,450 372,438',
    labelPos: { x: 484, y: 345 },
    demoCoords: { lat: 19.8135, lng: 85.8312 },
    sampleZone: 'Demo Zone E · Puri Coastal Line',
  },
];
// Check sum: meters = 248+236+224+198+185 = 1,091
// Check sum: daily energy = 10840+10420+9850+8140+7350 = 46,600 kWh = 46.6 MWh/day

export const INITIAL_TRANSFORMERS = [
  { id: 'TRF-01', divisionId: 'DIV-01', name: 'DTR Patia-01 (Demo)', ratedKVA: 500, loadPctSample: 76, demoCoords: { lat: 20.354, lng: 85.822 } },
  { id: 'TRF-02', divisionId: 'DIV-01', name: 'DTR InfoCity-02 (Demo)', ratedKVA: 315, loadPctSample: 88, demoCoords: { lat: 20.358, lng: 85.812 } },
  { id: 'TRF-03', divisionId: 'DIV-02', name: 'DTR SaheedNagar-01 (Demo)', ratedKVA: 500, loadPctSample: 82, demoCoords: { lat: 20.292, lng: 85.844 } },
  { id: 'TRF-04', divisionId: 'DIV-02', name: 'DTR MasterCanteen-02 (Demo)', ratedKVA: 315, loadPctSample: 69, demoCoords: { lat: 20.268, lng: 85.843 } },
  { id: 'TRF-05', divisionId: 'DIV-03', name: 'DTR Badambadi-01 (Demo)', ratedKVA: 500, loadPctSample: 91, demoCoords: { lat: 20.456, lng: 85.875 } },
  { id: 'TRF-06', divisionId: 'DIV-03', name: 'DTR LinkRoad-02 (Demo)', ratedKVA: 315, loadPctSample: 72, demoCoords: { lat: 20.449, lng: 85.889 } },
  { id: 'TRF-07', divisionId: 'DIV-04', name: 'DTR Jatni-01 (Demo)', ratedKVA: 250, loadPctSample: 64, demoCoords: { lat: 20.163, lng: 85.706 } },
  { id: 'TRF-08', divisionId: 'DIV-04', name: 'DTR Khordha-02 (Demo)', ratedKVA: 250, loadPctSample: 78, demoCoords: { lat: 20.184, lng: 85.622 } },
  { id: 'TRF-09', divisionId: 'DIV-05', name: 'DTR GrandRoad-01 (Demo)', ratedKVA: 315, loadPctSample: 86, demoCoords: { lat: 19.811, lng: 85.826 } },
  { id: 'TRF-10', divisionId: 'DIV-05', name: 'DTR PuriSouth-02 (Demo)', ratedKVA: 250, loadPctSample: 59, demoCoords: { lat: 19.798, lng: 85.814 } },
];

// Clearly fictional staff/accounts marked (Demo); reserved .test emails & 0000-000-XXX phones
export const INITIAL_USERS = [
  {
    id: 'EMP-001',
    employeeId: 'EMP-001',
    fullName: 'A. Pattnaik (Demo)',
    designation: 'Chief Grid Authority (Demo)',
    department: 'Directorate of Power Operations',
    divisionId: 'ALL',
    email: 'admin01@example.test',
    mobile: '0000-000-001',
    address: 'Sector 01, Demo Nagar, Bhubaneswar (Demo)',
    role: 'super_admin',
    status: 'Active',
    accessKey: 'pm-local-01',
  },
  {
    id: 'EMP-002',
    employeeId: 'EMP-002',
    fullName: 'S. Dash (Demo)',
    designation: 'Joint Commissioner (Demo)',
    department: 'Pilot Monitoring Wing',
    divisionId: 'ALL',
    email: 'authority02@example.test',
    mobile: '0000-000-002',
    address: 'Sector 02, Demo Nagar, Bhubaneswar (Demo)',
    role: 'higher_authority',
    status: 'Active',
    accessKey: 'pm-local-02',
  },
  {
    id: 'EMP-003',
    employeeId: 'EMP-003',
    fullName: 'R. Mohanty (Demo)',
    designation: 'Division Officer (Demo)',
    department: 'Bhubaneswar North Operations',
    divisionId: 'DIV-01',
    email: 'officer03@example.test',
    mobile: '0000-000-003',
    address: 'Block A, Patia Demo Office, Odisha (Demo)',
    role: 'division_officer',
    status: 'Active',
    accessKey: 'pm-local-03',
  },
  {
    id: 'EMP-004',
    employeeId: 'EMP-004',
    fullName: 'M. Behera (Demo)',
    designation: 'Field Technician (Demo)',
    department: 'Bhubaneswar North Field Crew',
    divisionId: 'DIV-01',
    email: 'field04@example.test',
    mobile: '0000-000-004',
    address: 'Crew Depot 01, Demo Road, Odisha (Demo)',
    role: 'field_worker',
    status: 'Active',
    accessKey: 'pm-local-04',
  },
  {
    id: 'EMP-005',
    employeeId: 'EMP-005',
    fullName: 'P. Swain (Demo)',
    designation: 'Triage Agent (Demo)',
    department: 'Consumer Grievance Cell',
    divisionId: 'ALL',
    email: 'agent05@example.test',
    mobile: '0000-000-005',
    address: 'Desk 05, Central Demo Cell, Odisha (Demo)',
    role: 'complaint_officer',
    status: 'Active',
    accessKey: 'pm-local-05',
  },
  {
    id: 'EMP-006',
    employeeId: 'EMP-006',
    fullName: 'Meter 001 (Demo)',
    designation: 'Consumer Account (Demo)',
    department: 'LT-Domestic Subscriber',
    divisionId: 'DIV-01',
    consumerId: 'MTR-001',
    email: 'meter001@example.test',
    mobile: '0000-000-006',
    address: 'Alias Record — No Real Address Stored (Demo)',
    role: 'consumer',
    status: 'Active',
    accessKey: 'pm-local-06',
  },
];

// Additional fictional officer lookup names linked to division rosters
export const OFFICER_ROSTER = {
  'EMP-003': 'R. Mohanty (Demo)',
  'EMP-004': 'M. Behera (Demo)',
  'EMP-005': 'P. Swain (Demo)',
  'EMP-006': 'N. Sahoo (Demo)',
  'EMP-007': 'K. Jena (Demo)',
  'EMP-008': 'L. Tripathy (Demo)',
  'EMP-009': 'T. Nayak (Demo)',
  'EMP-010': 'B. Panda (Demo)',
  'EMP-011': 'D. Barik (Demo)',
  'EMP-012': 'H. Samal (Demo)',
};

// Segment fallback data matching exact prompt specification
export const CONSUMER_SEGMENTS = [
  {
    id: 'SEG-1',
    name: 'Heavy steady users',
    count: 297,
    pct: 27,
    eveningEnergySharePct: 67,
    avgDailyKWh: 92,
    recommendation: 'Offer time-of-day (ToD) tariffs and peak-shift reminders between 18:00–22:00.',
    source: 'mock',
  },
  {
    id: 'SEG-2',
    name: 'Light daytime users',
    count: 494,
    pct: 45,
    eveningEnergySharePct: 16,
    avgDailyKWh: 18,
    recommendation: 'Low evening strain; suitable for automated SMS usage digests and efficiency tips.',
    source: 'mock',
  },
  {
    id: 'SEG-3',
    name: 'Weekday daytime users',
    count: 138,
    pct: 13,
    eveningEnergySharePct: 7,
    avgDailyKWh: 38,
    recommendation: 'Schedule preventive maintenance checks on weekends to minimise disruption.',
    source: 'mock',
  },
  {
    id: 'SEG-4',
    name: 'Intermittent-load users',
    count: 143,
    pct: 13,
    eveningEnergySharePct: 6,
    avgDailyKWh: 29,
    recommendation: 'Monitor sudden multi-day drops or spikes for "needs investigation" meter checks.',
    source: 'mock',
  },
  {
    id: 'SEG-5',
    name: 'Night public-light users',
    count: 20,
    pct: 2,
    eveningEnergySharePct: 4,
    avgDailyKWh: 46,
    recommendation: 'Check dusk-to-dawn relay timers automatically to avoid daytime running.',
    source: 'mock',
  },
];

// Build 96-point 15-minute profile summing to ~46.6 MWh/day with evening peak ~2.5 MW
export function build15MinuteProfile() {
  const points = [];
  let sumMW = 0;

  for (let i = 0; i < 96; i++) {
    const hour = Math.floor(i / 4);
    const min = (i % 4) * 15;
    const hFrac = hour + min / 60;
    // Diurnal shape matching Odisha residential/mixed pilot peaking ~19:30
    const base = 1.38;
    const morningBump = 0.56 * Math.exp(-Math.pow((hFrac - 9.5) / 2.6, 2));
    const middayDip = -0.1 * Math.exp(-Math.pow((hFrac - 14.0) / 1.8, 2));
    const eveningPeak = 1.12 * Math.exp(-Math.pow((hFrac - 19.5) / 2.2, 2));
    const rawMW = Math.max(1.18, base + morningBump + middayDip + eveningPeak);
    sumMW += rawMW;
    points.push({
      slot: i,
      label: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      rawMW,
    });
  }

  // Normalize strictly so total daily energy == 46.6 MWh (46,600 kWh)
  const targetSumMW = (PILOT_SCALE.targetDailyMWh * 4); // MW * 0.25h = MWh
  const scale = targetSumMW / sumMW;
  const scaled = points.map((p) => {
    const demandMW = Number((p.rawMW * scale).toFixed(3));
    return {
      slot: p.slot,
      label: p.label,
      demandMW,
      kwh: Math.round(demandMW * 250), // 15-min kWh = MW * 1000 * 0.25
    };
  });

  // Scale peak cleanly around 2.50 MW while staying coherent
  const currentMax = Math.max(...scaled.map((p) => p.demandMW));
  if (currentMax > 0) {
    const peakAdjust = PILOT_SCALE.targetEveningPeakMW / currentMax;
    return scaled.map((p) => {
      const demandMW = Number((p.demandMW * peakAdjust).toFixed(2));
      return {
        slot: p.slot,
        label: p.label,
        demandMW,
        kwh: Math.round(demandMW * 250),
      };
    });
  }
  return scaled;
}

export const OCTOBER_FORECAST_DATA = {
  source: 'model',
  note: 'Aug–Sep backtest vs October forecast (model estimate — human decides)',
  backtest: [
    { label: 'Aug W1', actualMWh: 321.4, predictedMWh: 317.8 },
    { label: 'Aug W2', actualMWh: 328.9, predictedMWh: 325.2 },
    { label: 'Aug W3', actualMWh: 331.2, predictedMWh: 334.0 },
    { label: 'Aug W4', actualMWh: 324.6, predictedMWh: 322.1 },
    { label: 'Sep W1', actualMWh: 319.8, predictedMWh: 321.5 },
    { label: 'Sep W2', actualMWh: 326.5, predictedMWh: 324.0 },
    { label: 'Sep W3', actualMWh: 329.1, predictedMWh: 327.6 },
    { label: 'Sep W4', actualMWh: 322.4, predictedMWh: 325.1 },
  ],
  forecast: [
    { label: 'Oct W1', predictedMWh: 326.8 },
    { label: 'Oct W2', predictedMWh: 331.4 },
    { label: 'Oct W3', predictedMWh: 335.2 },
    { label: 'Oct W4', predictedMWh: 329.0 },
  ],
};

// Weather sample panel explicitly flagged "Sample data, not from the dataset"
export const SAMPLE_WEATHER_DATA = {
  label: 'Sample data, not from the dataset',
  temperatureC: 31,
  humidityPct: 74,
  windKmh: 16,
  advisory: 'Moderate coastal humidity — monitor outdoor joints on Puri Coastal (Demo).',
  source: 'mock',
};

// Build 35 representative aliased meter records ("Meter 001" .. "Meter 035")
export function buildInitialConsumers() {
  const segCycle = ['SEG-1', 'SEG-2', 'SEG-2', 'SEG-3', 'SEG-4', 'SEG-1', 'SEG-5'];
  const tariffMap = {
    'SEG-1': 'LT-Domestic High',
    'SEG-2': 'LT-Domestic',
    'SEG-3': 'LT-Commercial',
    'SEG-4': 'LT-Domestic',
    'SEG-5': 'LT-Public Lighting',
  };

  return Array.from({ length: 35 }, (_, idx) => {
    const seq = idx + 1;
    const alias = `Meter ${String(seq).padStart(3, '0')}`;
    const div = INITIAL_DIVISIONS[idx % INITIAL_DIVISIONS.length];
    const segId = segCycle[idx % segCycle.length];
    const seg = CONSUMER_SEGMENTS.find((s) => s.id === segId);
    const trfList = INITIAL_TRANSFORMERS.filter((t) => t.divisionId === div.id);
    const trf = trfList[idx % trfList.length];

    const meterHealth =
      seq === 4 || seq === 14 || seq === 23
        ? 'Check meter'
        : seq === 9 || seq === 28
        ? 'Data missing'
        : 'Normal';

    const dailyAvg = seg.avgDailyKWh * (0.82 + ((seq * 13) % 36) / 100);
    const monthlyKWh = Math.round(dailyAvg * 30);
    const history = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'].map((month, mIdx) => {
      const mult = [1.05, 1.1, 1.04, 1.02, 0.99, 1.0][mIdx];
      return { month, kwh: Math.round(monthlyKWh * mult) };
    });

    const latestReading = 8400 + seq * 410 + monthlyKWh;
    const criticalFacility =
      seq === 5
        ? 'Hospital (Demo Registry)'
        : seq === 12
        ? 'Water Pumping Station (Demo Registry)'
        : 'None';

    return {
      id: `MTR-${String(seq).padStart(3, '0')}`,
      alias,
      name: alias, // Always alias-only for consumer display
      registrationNo: `REG-OD-${String(seq).padStart(4, '0')}`,
      connectionNo: `CN-${div.code}-${String(seq).padStart(4, '0')}`,
      circle: div.circle,
      divisionId: div.id,
      divisionName: div.name,
      subDivision: div.subDivision,
      section: div.section,
      areaType: div.areaType,
      tariffCategory: tariffMap[segId],
      category: tariffMap[segId],
      criticalFacility,
      transformerId: trf.id,
      segmentId: segId,
      meterNo: `SM-OD-${String(10000 + seq * 17)}`,
      meterReading: latestReading,
      previousReading: latestReading - monthlyKWh,
      monthlyConsumptionKWh: monthlyKWh,
      billIllustrativeINR: Math.round(monthlyKWh * PILOT_SCALE.illustrativeRateINRPerKWh),
      sanctionedLoadKW: segId === 'SEG-1' ? 7 : segId === 'SEG-3' ? 12 : 3,
      mobile: `0000-000-${String(100 + seq)}`,
      email: `meter${String(seq).padStart(3, '0')}@example.test`,
      zoneLabel: `${div.sampleZone} · ${trf.id}`,
      meterHealth,
      healthSource: meterHealth === 'Check meter' ? 'model' : meterHealth === 'Data missing' ? 'rule' : 'model',
      status: meterHealth === 'Check meter' ? 'Needs investigation' : meterHealth === 'Data missing' ? 'Data missing' : 'Active',
      investigationNote:
        meterHealth === 'Check meter'
          ? 'Irregular consumption pattern detected — needs investigation (model estimate).'
          : meterHealth === 'Data missing'
          ? 'Interval readings absent > 24h (rule check).'
          : 'Reading intervals consistent.',
      demoCoords: {
        lat: Number((trf.demoCoords.lat + ((seq % 5) - 2) * 0.004).toFixed(4)),
        lng: Number((trf.demoCoords.lng + (((seq * 3) % 5) - 2) * 0.004).toFixed(4)),
      },
      consumptionHistory: history,
    };
  });
}

function hoursFromNowISO(hoursDelta) {
  return new Date(Date.now() + hoursDelta * 3600 * 1000).toISOString();
}

const SAMPLE_SVG_OFFSETS = [
  [-55, -28], [32, -32], [62, 16], [-35, 34], [24, 42], [-68, 12],
];

// Deterministic rule helper for priority / safety lane / SLA target
export function computeComplaintAssessment({
  uiCategory,
  description = '',
  isFallenWireDanger = false,
  isEmergency = false,
  criticalFacility = 'None',
  clusterCount = 1,
  slaConfig = DEFAULT_SLA_CONFIG,
  divisionSubDivision = 'Section Office (Demo)',
}) {
  const lower = String(description).toLowerCase();
  const textMentionsDanger =
    /fallen|wire|spark|shock|fire|pole|danger|smoke|burn/.test(lower);
  const safetyLane =
    Boolean(isFallenWireDanger) ||
    Boolean(isEmergency) ||
    uiCategory === 'Fallen Wire / Safety Danger' ||
    textMentionsDanger;

  const isTransformer =
    uiCategory === 'Transformer Failure' || /transformer|dtr|oil/.test(lower);
  const isCriticalFacility = criticalFacility && criticalFacility !== 'None';

  let predictedType = uiCategory;
  if (safetyLane) predictedType = 'Safety Hazard / Fallen Wire';
  else if (isTransformer) predictedType = 'Transformer Failure';
  else if (clusterCount >= 3 && /outage|no supply|power/.test(uiCategory.toLowerCase())) {
    predictedType = 'Cluster Feeder Outage';
  }

  let priorityScore = 40;
  if (safetyLane) priorityScore = 98;
  else if (isTransformer) priorityScore = 92;
  else if (isCriticalFacility) priorityScore = 90;
  else if (uiCategory === 'No Supply / Outage') priorityScore = 76;
  else if (uiCategory === 'Voltage Fluctuation') priorityScore = 64;
  else if (uiCategory === 'Meter Fault') priorityScore = 52;
  else if (uiCategory === 'Billing Issue') priorityScore = 38;
  else if (uiCategory === 'Streetlight Fault') priorityScore = 30;
  else priorityScore = 44;

  if (clusterCount >= 3) priorityScore = Math.min(100, priorityScore + 10);

  const priority =
    safetyLane || isTransformer || isCriticalFacility || priorityScore >= 85
      ? 'Critical'
      : priorityScore >= 65
      ? 'High'
      : priorityScore >= 42
      ? 'Medium'
      : 'Low';

  const targetHours = slaConfig[priority] || 16;
  const expectedHours = safetyLane
    ? 1.5
    : isTransformer
    ? Number((targetHours + 2.5).toFixed(1)) // May exceed target time!
    : clusterCount >= 3
    ? Number((targetHours + 1.5).toFixed(1))
    : Math.max(2, Number((targetHours * 0.72).toFixed(1)));

  const mayExceedTarget = expectedHours > targetHours;

  const topReasons = [];
  if (safetyLane) topReasons.push('Safety-lane trigger: fallen wire / immediate public hazard.');
  if (isTransformer) topReasons.push('Transformer failures are always classified Critical.');
  if (isCriticalFacility) topReasons.push(`Critical facility connected: ${criticalFacility}.`);
  if (clusterCount >= 3) topReasons.push(`Possible outage cluster (${clusterCount}) detected on same transformer.`);
  if (mayExceedTarget) topReasons.push(`Expected ${expectedHours}h exceeds ${targetHours}h target time (rule).`);
  if (topReasons.length === 0) topReasons.push(`Baseline triage for ${uiCategory} via ${divisionSubDivision}.`);

  const confidence = safetyLane ? 0.96 : isTransformer ? 0.91 : 0.84;

  return {
    predictedType,
    confidence,
    assignedOffice: divisionSubDivision,
    expectedHours,
    targetHours,
    predictedImpactMeters: safetyLane ? 65 : isTransformer ? 88 : clusterCount >= 3 ? clusterCount * 14 : 6,
    clusterCount,
    priorityScore,
    priorityTier: priority,
    priority,
    safetyLane,
    mayExceedTarget,
    mayExceedSource: 'rule',
    topReasons,
    source: safetyLane || isTransformer ? 'rule' : 'mock',
  };
}

const COMPLAINT_SEED = [
  { mIdx: 0, cat: 'Fallen Wire / Safety Danger', status: 'Assigned', subH: -2, danger: true, emerg: true, desc: 'Low-hanging live service wire spotted beside lane corner (Demo).' },
  { mIdx: 1, cat: 'Transformer Failure', status: 'In Progress', subH: -5, desc: 'Smoke observed near DTR feeder unit after evening load peak (Demo).' },
  { mIdx: 5, cat: 'No Supply / Outage', status: 'Pending', subH: -3, desc: 'No electricity supply since evening peak slot (Demo).' },
  { mIdx: 10, cat: 'No Supply / Outage', status: 'Verified', subH: -2.5, desc: 'Complete power cut reported on adjacent lane (Demo).' },
  { mIdx: 15, cat: 'No Supply / Outage', status: 'In Progress', subH: -1.8, desc: 'Multiple meters reporting outage on same transformer (Demo).' },
  { mIdx: 4, cat: 'Voltage Fluctuation', status: 'In Progress', subH: -9, desc: 'Hospital demo feeder reporting voltage drops below 195V (Demo).' },
  { mIdx: 11, cat: 'Meter Fault', status: 'Awaiting Confirmation', subH: -18, fieldDone: true, desc: 'Smart meter display blank; crew reset terminal (Demo).' },
  { mIdx: 3, cat: 'Meter Fault', status: 'Under Review', subH: -28, fieldDone: true, consumerNotFixed: true, desc: 'Consumption jumped unexpectedly — needs investigation (Demo).' },
  { mIdx: 2, cat: 'Billing Issue', status: 'Pending', subH: -14, desc: 'Illustrative bill estimate appears higher than prior cycle (Demo).' },
  { mIdx: 6, cat: 'Streetlight Fault', status: 'Assigned', subH: -20, desc: 'Public-light feeder relay stayed off after dusk (Demo).' },
  { mIdx: 7, cat: 'Overhead Line / Pole', status: 'Verified', subH: -6, desc: 'Tilted service bracket noticed near lane junction (Demo).' },
  { mIdx: 8, cat: 'New Connection', status: 'Pending', subH: -30, desc: 'New LT domestic service drop awaiting slot confirmation (Demo).' },
  { mIdx: 13, cat: 'Meter Fault', status: 'In Progress', subH: -11, desc: 'Meter reading interval missing intermittently — needs investigation (Demo).' },
  { mIdx: 16, cat: 'Load Enhancement', status: 'Assigned', subH: -40, desc: 'Sanctioned load upgrade request from 3 kW to 7 kW (Demo).' },
  { mIdx: 18, cat: 'Voltage Fluctuation', status: 'Awaiting Confirmation', subH: -16, fieldDone: true, desc: 'Evening voltage flicker; tap adjusted at DTR (Demo).' },
  { mIdx: 19, cat: 'No Supply / Outage', status: 'Resolved', subH: -48, resH: -42, fieldDone: true, consumerDone: true, desc: 'Feeder fuse replaced and supply confirmed restored (Demo).' },
  { mIdx: 20, cat: 'Billing Issue', status: 'Resolved', subH: -72, resH: -56, fieldDone: true, consumerDone: true, desc: 'Tariff adjustment reviewed and closed with confirmation (Demo).' },
  { mIdx: 22, cat: 'Streetlight Fault', status: 'Resolved', subH: -88, resH: -70, fieldDone: true, consumerDone: true, desc: 'Dusk-to-dawn relay timer replaced (Demo).' },
  { mIdx: 24, cat: 'Meter Fault', status: 'Resolved', subH: -96, resH: -80, fieldDone: true, consumerDone: true, desc: 'Re-sealed smart meter after interval diagnostic check (Demo).' },
  { mIdx: 26, cat: 'Transformer Failure', status: 'Resolved', subH: -110, resH: -102, fieldDone: true, consumerDone: true, desc: 'Bushing fault repaired and DTR returned to service (Demo).' },
  { mIdx: 28, cat: 'No Supply / Outage', status: 'Verified', subH: -4, desc: 'Intermittent supply trip reported twice in 3 hours (Demo).' },
  { mIdx: 30, cat: 'Voltage Fluctuation', status: 'Pending', subH: -7, desc: 'Appliance trips reported during evening peak slot (Demo).' },
  { mIdx: 32, cat: 'Overhead Line / Pole', status: 'Assigned', subH: -10, desc: 'Tree branches brushing insulated feeder cable (Demo).' },
  { mIdx: 34, cat: 'New Connection', status: 'Resolved', subH: -130, resH: -105, fieldDone: true, consumerDone: true, desc: 'Service meter commissioned and active (Demo).' },
];

export function buildInitialComplaints(consumers) {
  const divMap = Object.fromEntries(INITIAL_DIVISIONS.map((d) => [d.id, d]));
  const divCounter = {};

  // Pre-count outage complaints per transformer for cluster badge
  const clusterCounts = {};
  COMPLAINT_SEED.forEach((s) => {
    if (s.cat === 'No Supply / Outage' || s.cat === 'Transformer Failure') {
      const c = consumers[s.mIdx % consumers.length];
      clusterCounts[c.transformerId] = (clusterCounts[c.transformerId] || 0) + 1;
    }
  });

  return COMPLAINT_SEED.map((seed, idx) => {
    const consumer = consumers[seed.mIdx % consumers.length];
    const div = divMap[consumer.divisionId];
    const count = divCounter[div.id] || 0;
    divCounter[div.id] = count + 1;
    const offset = SAMPLE_SVG_OFFSETS[count % SAMPLE_SVG_OFFSETS.length];

    const officerId = div.officers[idx % div.officers.length];
    const officerName = OFFICER_ROSTER[officerId] || 'Officer (Demo)';
    const clusterCount =
      seed.cat === 'No Supply / Outage' || seed.cat === 'Transformer Failure'
        ? Math.max(clusterCounts[consumer.transformerId] || 1, idx >= 2 && idx <= 4 ? 3 : 1)
        : 1;

    const assessment = computeComplaintAssessment({
      uiCategory: seed.cat,
      description: seed.desc,
      isFallenWireDanger: Boolean(seed.danger),
      isEmergency: Boolean(seed.emerg),
      criticalFacility: consumer.criticalFacility,
      clusterCount,
      slaConfig: DEFAULT_SLA_CONFIG,
      divisionSubDivision: div.subDivision,
    });

    const submissionDate = hoursFromNowISO(seed.subH);
    const deadline = hoursFromNowISO(seed.subH + assessment.targetHours);
    const resolutionDate = seed.resH != null ? hoursFromNowISO(seed.resH) : null;

    const history = [
      {
        timestamp: submissionDate,
        action: 'Complaint Submitted',
        actor: consumer.alias,
        note: `Channel: Web/App · ${seed.cat}`,
      },
      {
        timestamp: hoursFromNowISO(seed.subH + 0.4),
        action: assessment.safetyLane ? 'Routed to Safety Lane' : 'Triage Estimate Generated',
        actor: `System (${assessment.source})`,
        note: `${assessment.predictedType} · ${assessment.priorityTier} (score ${assessment.priorityScore})`,
      },
    ];

    if (seed.fieldDone) {
      history.push({
        timestamp: hoursFromNowISO(Math.min(seed.subH + 3, -0.5)),
        action: 'Field Worker: Work done',
        actor: 'M. Behera (Demo)',
        note: 'Field restoration completed; awaiting consumer confirmation.',
      });
    }
    if (seed.consumerNotFixed) {
      history.push({
        timestamp: hoursFromNowISO(-0.3),
        action: 'Consumer: Not fixed',
        actor: consumer.alias,
        note: 'Moved to Under Review for officer decision (accept / reopen / reassign).',
      });
    }
    if (seed.consumerDone && resolutionDate) {
      history.push({
        timestamp: resolutionDate,
        action: 'Consumer: Solved (Dual Confirmation Complete)',
        actor: consumer.alias,
        note: 'Both field worker and consumer confirmed — status set to Resolved.',
      });
    }

    return {
      id: `CMP-2026-${String(idx + 1).padStart(4, '0')}`,
      consumerId: consumer.id,
      consumerAlias: consumer.alias,
      consumerName: consumer.alias, // Alias-only rule
      registrationNo: consumer.registrationNo,
      mobile: consumer.mobile,
      circle: consumer.circle,
      divisionId: div.id,
      divisionName: div.name,
      subDivision: consumer.subDivision,
      section: consumer.section,
      areaType: consumer.areaType,
      tariffCategory: consumer.tariffCategory,
      transformerId: consumer.transformerId,
      channel: 'Web/App',
      uiCategory: seed.cat,
      category: seed.cat,
      description: seed.desc,
      isFallenWireDanger: Boolean(seed.danger),
      isEmergency: Boolean(seed.emerg),
      criticalFacility: consumer.criticalFacility,
      submissionDate,
      deadline,
      resolutionDate,
      assignedOfficerId: officerId,
      assignedOfficer: officerName,
      status: seed.status,
      priority: assessment.priority,
      priorityScore: assessment.priorityScore,
      targetHours: assessment.targetHours,
      expectedHours: assessment.expectedHours,
      mayExceedTarget: assessment.mayExceedTarget,
      mayExceedSource: 'rule',
      prediction: assessment,
      fieldWorkerConfirmed: Boolean(seed.fieldDone),
      consumerConfirmed: Boolean(seed.consumerDone),
      remarks: seed.consumerNotFixed
        ? 'Returned by consumer as Not fixed — awaiting officer review.'
        : seed.fieldDone && !seed.consumerDone
        ? 'Field work done — awaiting consumer Solved / Not fixed confirmation.'
        : seed.status === 'Resolved'
        ? 'Confirmed by both field worker and consumer.'
        : 'Monitoring under demo SLA target.',
      mapCoords: { x: div.labelPos.x + offset[0], y: div.labelPos.y + offset[1] },
      demoCoords: consumer.demoCoords,
      overrideHistory: [],
      history,
    };
  });
}

export function createSeedState() {
  const consumers = buildInitialConsumers();
  const complaints = buildInitialComplaints(consumers);
  const profile15Min = build15MinuteProfile();

  return {
    version: 2,
    pilotScale: PILOT_SCALE,
    divisions: INITIAL_DIVISIONS,
    transformers: INITIAL_TRANSFORMERS,
    consumers,
    complaints,
    users: INITIAL_USERS,
    rolePermissions: DEFAULT_ROLE_PERMISSIONS,
    slaConfig: DEFAULT_SLA_CONFIG,
    smartMeterTelemetry: {
      source: 'mock',
      intervalMinutes: 15,
      totalSmartMeters: PILOT_SCALE.totalSmartMeters,
      profile24h: profile15Min,
      octoberForecast: OCTOBER_FORECAST_DATA,
      segments: CONSUMER_SEGMENTS,
      weatherSample: SAMPLE_WEATHER_DATA,
    },
    exportHistory: [
      {
        id: 'EXP-001',
        timestamp: hoursFromNowISO(-12),
        fileName: 'power_monitor_aliases_sample.xlsx',
        filterLabel: 'All Complaints (Aliases Only)',
        rowCount: complaints.length,
        exportedBy: 'A. Pattnaik (Demo)',
      },
    ],
  };
}
