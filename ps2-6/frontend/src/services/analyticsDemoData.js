// Clearly labelled DEMO DATA generator for Power Monitor – Analytics Portal.
// Deterministic values ensure charts, KPI cards, and tables reconcile accurately.

export const ANALYST_AVATAR_URL = "/assets/images/avatar_analyst_1797801694177.jpg";
export const SUBSTATION_BANNER_URL = "/assets/images/grid_substation_night_1797801694451.jpg";

export const DIVISIONS = [
  "North Metro",
  "South Coastal",
  "East Industrial",
  "West Suburban",
];

export const CONSUMER_CATEGORIES = [
  "Residential",
  "Commercial",
  "Industrial",
  "Municipal",
];

export const SERIES_COLORS = [
  "var(--pm-info)",
  "var(--pm-surface-active)",
  "var(--pm-violet)",
  "var(--pm-success)",
  "var(--pm-warning)",
  "var(--pm-warning)",
  "var(--pm-danger)",
  "var(--pm-info)",
  "var(--pm-violet)",
  "var(--pm-warning)",
];

export const INVESTIGATION_STATUSES = [
  "New Alert",
  "Under Review",
  "Verified",
  "False Positive",
  "Investigation Required",
];

export const TRANSFER_STATUSES = [
  "Draft",
  "Uploaded",
  "Sent",
  "Received",
  "Acknowledged",
];

export const REPORT_CATEGORIES = [
  "Consumption Report",
  "Transformer Analysis Report",
  "Abnormal Consumption Report",
  "Meter Health Report",
  "Peak Demand Report",
  "Weather Impact Brief",
];

export const DEPARTMENTS = [
  "Grid Analytics & Monitoring Cell",
  "Distribution Operations Division",
  "Metering & Vigilance Wing",
  "Transformer Maintenance Unit",
  "Chief Engineer Office (Higher Authority)",
  "Regulatory Compliance Cell",
];

export const DEFAULT_PROFILE = {
  name: "Arjun Deshmukh",
  employeeId: "EMP-EL-4082",
  designation: "Senior Grid Analyst",
  department: "Grid Analytics & Monitoring Cell",
  division: "North Metro",
  email: "arjun.deshmukh@powergrid.example",
  phone: "+91 98200 41108",
  avatar: ANALYST_AVATAR_URL,
};

export const DEFAULT_SETTINGS = {
  energyUnit: "kWh", // "kWh" | "MWh"
  demandUnit: "MW", // "kW" | "MW"
  safeLoadThreshold: 85, // %
  weatherProvider: "sample", // "sample" | "open-meteo" | "custom-url"
  weatherCity: "",
  weatherApiUrl: "",
  weatherApiKeyConfigured: false,
  backendBaseUrl: "",
  backendMode: "demo-local", // "demo-local" | "rest-api"
  autoRefreshClock: true,
};

// Deterministic pseudo-random helper
function seeded(seed) {
  let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const AREA_DEFINITIONS = [
  {
    id: "AREA-A",
    shortName: "Area A",
    name: "Area A – Central Hub",
    division: "North Metro",
    consumers: 6420,
    baseDailyKwh: 96500,
    basePeakKw: 5420,
    peakHour: "19:30",
    dominantCategory: "Commercial",
  },
  {
    id: "AREA-B",
    shortName: "Area B",
    name: "Area B – Industrial Estate",
    division: "East Industrial",
    consumers: 1840,
    baseDailyKwh: 128400,
    basePeakKw: 7180,
    peakHour: "14:45",
    dominantCategory: "Industrial",
  },
  {
    id: "AREA-C",
    shortName: "Area C",
    name: "Area C – Harbor View",
    division: "South Coastal",
    consumers: 4980,
    baseDailyKwh: 68200,
    basePeakKw: 3910,
    peakHour: "20:15",
    dominantCategory: "Residential",
  },
  {
    id: "AREA-D",
    shortName: "Area D",
    name: "Area D – Tech Park",
    division: "East Industrial",
    consumers: 2610,
    baseDailyKwh: 109800,
    basePeakKw: 6250,
    peakHour: "15:15",
    dominantCategory: "Commercial",
  },
  {
    id: "AREA-E",
    shortName: "Area E",
    name: "Area E – Riverfront",
    division: "West Suburban",
    consumers: 3890,
    baseDailyKwh: 49600,
    basePeakKw: 2890,
    peakHour: "20:45",
    dominantCategory: "Residential",
  },
  {
    id: "AREA-F",
    shortName: "Area F",
    name: "Area F – Old Town",
    division: "North Metro",
    consumers: 5340,
    baseDailyKwh: 58900,
    basePeakKw: 3420,
    peakHour: "21:00",
    dominantCategory: "Residential",
  },
  {
    id: "AREA-G",
    shortName: "Area G",
    name: "Area G – Airport Zone",
    division: "South Coastal",
    consumers: 1920,
    baseDailyKwh: 84300,
    basePeakKw: 4780,
    peakHour: "17:30",
    dominantCategory: "Municipal",
  },
  {
    id: "AREA-H",
    shortName: "Area H",
    name: "Area H – Green Valley",
    division: "West Suburban",
    consumers: 2860,
    baseDailyKwh: 29400,
    basePeakKw: 1740,
    peakHour: "19:45",
    dominantCategory: "Residential",
  },
  {
    id: "AREA-I",
    shortName: "Area I",
    name: "Area I – University Belt",
    division: "North Metro",
    consumers: 3120,
    baseDailyKwh: 41800,
    basePeakKw: 2490,
    peakHour: "16:30",
    dominantCategory: "Municipal",
  },
  {
    id: "AREA-J",
    shortName: "Area J",
    name: "Area J – Logistics Corridor",
    division: "East Industrial",
    consumers: 1470,
    baseDailyKwh: 32600,
    basePeakKw: 1980,
    peakHour: "13:30",
    dominantCategory: "Industrial",
  },
];

function buildDateLabels(daysCount) {
  const anchor = new Date("2026-12-20T00:00:00");
  const dates = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const short = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    dates.push({ iso, short, dayOfWeek: d.getDay() });
  }
  return dates;
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const SEASONAL_FACTORS = [
  0.86, 0.89, 0.98, 1.12, 1.24, 1.19,
  1.06, 1.03, 0.99, 0.95, 0.88, 0.91,
];

function buildWeatherAndDailyRecords() {
  const dates = buildDateLabels(30);
  const weatherDaily = dates.map((d, idx) => {
    const wave = Math.sin(idx * 0.42) * 3.8 + Math.cos(idx * 0.17) * 2.1;
    const temp = Number((29.5 + wave + (seeded(idx + 3) - 0.5) * 1.8).toFixed(1));
    const humidity = Math.round(52 + Math.cos(idx * 0.31) * 18 + (seeded(idx + 11) - 0.5) * 8);
    const rainRoll = seeded(idx + 27);
    const rainfall = rainRoll > 0.72 ? Number(((rainRoll - 0.72) * 46).toFixed(1)) : 0;
    const windSpeed = Number((8 + seeded(idx + 41) * 14).toFixed(1));
    let condition = "Clear & Warm";
    if (rainfall > 6) condition = "Heavy Rain";
    else if (rainfall > 0) condition = "Light Showers";
    else if (temp >= 33) condition = "Hot & Sunny";
    else if (humidity >= 68) condition = "Partly Cloudy";
    else condition = "Partly Sunny";

    return {
      date: d.iso,
      label: d.short,
      temperature: temp,
      humidity: Math.min(94, Math.max(30, humidity)),
      rainfall,
      windSpeed,
      condition,
      // Cooling load multiplier derived from ambient temperature
      coolingFactor: Number((1 + Math.max(0, temp - 26) * 0.024).toFixed(3)),
    };
  });

  const areas = AREA_DEFINITIONS.map((area, aIdx) => {
    const daily = dates.map((d, dIdx) => {
      const w = weatherDaily[dIdx];
      const weekendDip =
        d.dayOfWeek === 0 || d.dayOfWeek === 6
          ? area.dominantCategory === "Commercial" || area.dominantCategory === "Industrial"
            ? 0.87
            : 1.07
          : 1.0;
      const noise = 0.94 + seeded(aIdx * 100 + dIdx + 7) * 0.13;
      const consumptionKwh = Math.round(area.baseDailyKwh * weekendDip * w.coolingFactor * noise);
      const peakNoise = 0.93 + seeded(aIdx * 130 + dIdx + 19) * 0.16;
      const peakDemandKw = Math.round(area.basePeakKw * weekendDip * w.coolingFactor * peakNoise);
      const minDemandKw = Math.round(peakDemandKw * (0.36 + seeded(aIdx * 51 + dIdx) * 0.14));

      // Compute peak time with small daily variance
      const [hStr, mStr] = area.peakHour.split(":");
      const shiftMin = Math.round((seeded(aIdx * 19 + dIdx) - 0.5) * 40);
      const totalMin = Number(hStr) * 60 + Number(mStr) + shiftMin;
      const ph = String(Math.floor(totalMin / 60) % 24).padStart(2, "0");
      const pm = String(((totalMin % 60) + 60) % 60).padStart(2, "0");

      return {
        date: d.iso,
        label: d.short,
        consumptionKwh,
        peakDemandKw,
        minDemandKw,
        avgDemandKw: Math.round((consumptionKwh / 24)),
        peakTime: `${ph}:${pm}`,
        temperature: w.temperature,
      };
    });

    const weekly = Array.from({ length: 12 }, (_, wIdx) => {
      const noise = 0.91 + seeded(aIdx * 77 + wIdx + 5) * 0.2;
      const consumptionKwh = Math.round(area.baseDailyKwh * 7 * noise);
      const peakDemandKw = Math.round(area.basePeakKw * (0.94 + seeded(aIdx * 43 + wIdx) * 0.18));
      return {
        date: `2026-W${String(41 + wIdx).padStart(2, "0")}`,
        label: `Wk ${wIdx + 1}`,
        consumptionKwh,
        peakDemandKw,
        minDemandKw: Math.round(peakDemandKw * 0.39),
        avgDemandKw: Math.round(consumptionKwh / 168),
        peakTime: area.peakHour,
      };
    });

    const monthly = MONTH_LABELS.map((m, mIdx) => {
      const season = SEASONAL_FACTORS[mIdx];
      const noise = 0.96 + seeded(aIdx * 61 + mIdx + 3) * 0.08;
      const consumptionKwh = Math.round(area.baseDailyKwh * 30 * season * noise);
      const peakDemandKw = Math.round(area.basePeakKw * season * (0.96 + seeded(aIdx * 37 + mIdx) * 0.1));
      return {
        date: `2026-${String(mIdx + 1).padStart(2, "0")}`,
        label: m,
        consumptionKwh,
        peakDemandKw,
        minDemandKw: Math.round(peakDemandKw * 0.37),
        avgDemandKw: Math.round(consumptionKwh / 720),
        peakTime: area.peakHour,
      };
    });

    const yearly = [2022, 2023, 2024, 2025, 2026].map((yr, yIdx) => {
      const growth = 0.84 + yIdx * 0.045;
      const noise = 0.97 + seeded(aIdx * 29 + yIdx) * 0.06;
      const consumptionKwh = Math.round(area.baseDailyKwh * 365 * growth * noise);
      const peakDemandKw = Math.round(area.basePeakKw * (growth + 0.03) * noise);
      return {
        date: String(yr),
        label: String(yr),
        consumptionKwh,
        peakDemandKw,
        minDemandKw: Math.round(peakDemandKw * 0.34),
        avgDemandKw: Math.round(consumptionKwh / 8760),
        peakTime: area.peakHour,
      };
    });

    return {
      ...area,
      color: SERIES_COLORS[aIdx % SERIES_COLORS.length],
      daily,
      weekly,
      monthly,
      yearly,
    };
  });

  const forecast = [
    { day: "Mon", temp: 32, high: 34, low: 24, condition: "Hot & Sunny", rainChance: 10 },
    { day: "Tue", temp: 33, high: 35, low: 25, condition: "Hot & Sunny", rainChance: 5 },
    { day: "Wed", temp: 30, high: 32, low: 23, condition: "Partly Cloudy", rainChance: 25 },
    { day: "Thu", temp: 28, high: 30, low: 22, condition: "Light Showers", rainChance: 65 },
    { day: "Fri", temp: 29, high: 31, low: 22, condition: "Partly Sunny", rainChance: 20 },
  ];

  const latestWeather = weatherDaily[weatherDaily.length - 1];

  return {
    areas,
    weather: {
      location: "Metro Grid Control Zone",
      updatedAt: latestWeather.date,
      current: {
        temperature: latestWeather.temperature,
        humidity: latestWeather.humidity,
        rainfall: latestWeather.rainfall,
        windSpeed: latestWeather.windSpeed,
        condition: latestWeather.condition,
        feelsLike: Number((latestWeather.temperature + 1.9).toFixed(1)),
      },
      daily: weatherDaily,
      forecast,
    },
  };
}

const INITIAL_CONSUMERS = [
  {
    id: "CON-1001", regNo: "REG-NM-88101", meterId: "MTR-9001", areaId: "AREA-A",
    area: "Area A – Central Hub", division: "North Metro", category: "Commercial",
    previousReading: 18420, currentReading: 18610, expectedKwh: 820, areaAvgKwh: 740,
    historyKwh: [810, 795, 830, 815, 790, 190], status: "New Alert",
    anomalyNote: "Sudden unexpected reduction compared with trailing 5-cycle average.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1002", regNo: "REG-EI-74219", meterId: "MTR-9002", areaId: "AREA-B",
    area: "Area B – Industrial Estate", division: "East Industrial", category: "Industrial",
    previousReading: 91240, currentReading: 91240, expectedKwh: 2650, areaAvgKwh: 2480,
    historyKwh: [2590, 2610, 0, 0, 0, 0], status: "Investigation Required",
    anomalyNote: "Repeated zero consumption recorded across 4 consecutive billing cycles.",
    meterIssue: "Repeated Identical Readings",
  },
  {
    id: "CON-1003", regNo: "REG-SC-55204", meterId: "MTR-9003", areaId: "AREA-C",
    area: "Area C – Harbor View", division: "South Coastal", category: "Residential",
    previousReading: 6210, currentReading: 6630, expectedKwh: 410, areaAvgKwh: 390,
    historyKwh: [395, 405, 412, 398, 402, 420], status: "Verified",
    anomalyNote: "Within normal seasonal variance.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1004", regNo: "REG-EI-74388", meterId: "MTR-9004", areaId: "AREA-D",
    area: "Area D – Tech Park", division: "East Industrial", category: "Commercial",
    previousReading: 44100, currentReading: 46340, expectedKwh: 1290, areaAvgKwh: 1210,
    historyKwh: [1250, 1275, 1300, 1280, 1310, 2240], status: "Under Review",
    anomalyNote: "Unusually high consumption spike exceeding expected load by 73.6%.",
    meterIssue: "Unusual Fluctuations",
  },
  {
    id: "CON-1005", regNo: "REG-WS-31092", meterId: "MTR-9005", areaId: "AREA-E",
    area: "Area E – Riverfront", division: "West Suburban", category: "Residential",
    previousReading: 7940, currentReading: 8010, expectedKwh: 380, areaAvgKwh: 350,
    historyKwh: [370, 365, 382, 355, 110, 70], status: "Under Review",
    anomalyNote: "Two-cycle downward consumption gap diverging from neighborhood average.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1006", regNo: "REG-NM-88412", meterId: "MTR-9006", areaId: "AREA-F",
    area: "Area F – Old Town", division: "North Metro", category: "Residential",
    previousReading: 12550, currentReading: 12550, expectedKwh: 340, areaAvgKwh: 325,
    historyKwh: [320, 330, 335, 0, 0, 0], status: "Investigation Required",
    anomalyNote: "Zero change in meter index across multiple consecutive readings.",
    meterIssue: "No Change Over Multiple Periods",
  },
  {
    id: "CON-1007", regNo: "REG-SC-55918", meterId: "MTR-9007", areaId: "AREA-G",
    area: "Area G – Airport Zone", division: "South Coastal", category: "Municipal",
    previousReading: 36820, currentReading: 37410, expectedKwh: 1450, areaAvgKwh: 1380,
    historyKwh: [1420, 1460, 1435, 1490, 1405, 590], status: "New Alert",
    anomalyNote: "Unexplained gap between expected load profile and recorded meter reading.",
    meterIssue: "Inconsistent Meter Data",
  },
  {
    id: "CON-1008", regNo: "REG-WS-31445", meterId: "MTR-9008", areaId: "AREA-H",
    area: "Area H – Green Valley", division: "West Suburban", category: "Residential",
    previousReading: 4120, currentReading: 4405, expectedKwh: 290, areaAvgKwh: 275,
    historyKwh: [280, 275, 290, 292, 286, 285], status: "False Positive",
    anomalyNote: "Confirmed normal consumption pattern.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1009", regNo: "REG-NM-88904", meterId: "MTR-9009", areaId: "AREA-I",
    area: "Area I – University Belt", division: "North Metro", category: "Municipal",
    previousReading: 22900, currentReading: 23310, expectedKwh: 430, areaAvgKwh: 420,
    historyKwh: [418, 422, 435, 429, 415, 410], status: "Verified",
    anomalyNote: "Consistent with academic schedule.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1010", regNo: "REG-EI-74802", meterId: "MTR-9010", areaId: "AREA-J",
    area: "Area J – Logistics Corridor", division: "East Industrial", category: "Industrial",
    previousReading: 58300, currentReading: 58300, expectedKwh: 1920, areaAvgKwh: 1810,
    historyKwh: [1890, 1875, 1910, 1900, null, null], status: "Investigation Required",
    anomalyNote: "Missing telemetry intervals followed by unchanged index reading.",
    meterIssue: "Missing Readings",
  },
  {
    id: "CON-1011", regNo: "REG-NM-88240", meterId: "MTR-9011", areaId: "AREA-A",
    area: "Area A – Central Hub", division: "North Metro", category: "Commercial",
    previousReading: 29110, currentReading: 29995, expectedKwh: 910, areaAvgKwh: 740,
    historyKwh: [880, 905, 895, 920, 900, 885], status: "Verified",
    anomalyNote: "Expected seasonal load.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1012", regNo: "REG-EI-74520", meterId: "MTR-9012", areaId: "AREA-B",
    area: "Area B – Industrial Estate", division: "East Industrial", category: "Industrial",
    previousReading: 112400, currentReading: 113020, expectedKwh: 2800, areaAvgKwh: 2480,
    historyKwh: [2740, 2790, 2810, 2695, 1280, 620], status: "New Alert",
    anomalyNote: "Sharp multi-cycle drop in active demand without outage ticket.",
    meterIssue: "Unusual Fluctuations",
  },
  {
    id: "CON-1013", regNo: "REG-SC-55410", meterId: "MTR-9013", areaId: "AREA-C",
    area: "Area C – Harbor View", division: "South Coastal", category: "Commercial",
    previousReading: 15840, currentReading: 16890, expectedKwh: 640, areaAvgKwh: 590,
    historyKwh: [620, 635, 610, 645, 660, 1050], status: "Under Review",
    anomalyNote: "Unexpected jump requiring meter multiplier check.",
    meterIssue: "Inconsistent Meter Data",
  },
  {
    id: "CON-1014", regNo: "REG-WS-31670", meterId: "MTR-9014", areaId: "AREA-E",
    area: "Area E – Riverfront", division: "West Suburban", category: "Residential",
    previousReading: 9380, currentReading: 9380, expectedKwh: 360, areaAvgKwh: 350,
    historyKwh: [350, 350, 350, 350, 350, 0], status: "New Alert",
    anomalyNote: "Identical consecutive readings followed by sudden zero reading.",
    meterIssue: "Repeated Identical Readings",
  },
  {
    id: "CON-1015", regNo: "REG-SC-55770", meterId: "MTR-9015", areaId: "AREA-G",
    area: "Area G – Airport Zone", division: "South Coastal", category: "Commercial",
    previousReading: 41890, currentReading: 42910, expectedKwh: 990, areaAvgKwh: 940,
    historyKwh: [970, 985, 1010, 995, 1005, 1020], status: "Verified",
    anomalyNote: "Matches terminal expansion load.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1016", regNo: "REG-NM-88622", meterId: "MTR-9016", areaId: "AREA-F",
    area: "Area F – Old Town", division: "North Metro", category: "Commercial",
    previousReading: 16210, currentReading: 16330, expectedKwh: 610, areaAvgKwh: 560,
    historyKwh: [590, 605, 580, 615, 290, 120], status: "Investigation Required",
    anomalyNote: "Steep reduction across last two cycles; irregular meter profile.",
    meterIssue: "Inconsistent Meter Data",
  },
  {
    id: "CON-1017", regNo: "REG-EI-74611", meterId: "MTR-9017", areaId: "AREA-D",
    area: "Area D – Tech Park", division: "East Industrial", category: "Commercial",
    previousReading: 72440, currentReading: 73790, expectedKwh: 1380, areaAvgKwh: 1210,
    historyKwh: [1340, 1365, 1370, 1390, 1345, 1350], status: "Verified",
    anomalyNote: "Stable commercial consumption.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1018", regNo: "REG-WS-31890", meterId: "MTR-9018", areaId: "AREA-H",
    area: "Area H – Green Valley", division: "West Suburban", category: "Residential",
    previousReading: 5110, currentReading: 5110, expectedKwh: 270, areaAvgKwh: 275,
    historyKwh: [265, 272, 270, null, null, 0], status: "Under Review",
    anomalyNote: "Missing reading sequence detected before zero entry.",
    meterIssue: "Missing Readings",
  },
  {
    id: "CON-1019", regNo: "REG-NM-88991", meterId: "MTR-9019", areaId: "AREA-I",
    area: "Area I – University Belt", division: "North Metro", category: "Residential",
    previousReading: 8620, currentReading: 9120, expectedKwh: 310, areaAvgKwh: 300,
    historyKwh: [305, 315, 295, 300, 312, 500], status: "False Positive",
    anomalyNote: "Unusual spike explained by temporary renovation work.",
    meterIssue: "Unusual Fluctuations",
  },
  {
    id: "CON-1020", regNo: "REG-EI-74931", meterId: "MTR-9020", areaId: "AREA-J",
    area: "Area J – Logistics Corridor", division: "East Industrial", category: "Industrial",
    previousReading: 66400, currentReading: 68140, expectedKwh: 1760, areaAvgKwh: 1810,
    historyKwh: [1730, 1750, 1745, 1770, 1755, 1740], status: "Verified",
    anomalyNote: "Consistent with cold-storage schedule.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1021", regNo: "REG-SC-55601", meterId: "MTR-9021", areaId: "AREA-C",
    area: "Area C – Harbor View", division: "South Coastal", category: "Residential",
    previousReading: 11200, currentReading: 11200, expectedKwh: 400, areaAvgKwh: 390,
    historyKwh: [390, 390, 390, 390, 390, 390], status: "Under Review",
    anomalyNote: "No change in recorded consumption across 6 periods.",
    meterIssue: "No Change Over Multiple Periods",
  },
  {
    id: "CON-1022", regNo: "REG-NM-88332", meterId: "MTR-9022", areaId: "AREA-A",
    area: "Area A – Central Hub", division: "North Metro", category: "Commercial",
    previousReading: 34210, currentReading: 34390, expectedKwh: 790, areaAvgKwh: 740,
    historyKwh: [780, 775, 795, 785, 790, 180], status: "Investigation Required",
    anomalyNote: "Positive consumption gap of 610 kWh requiring meter verification.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1023", regNo: "REG-EI-74109", meterId: "MTR-9023", areaId: "AREA-B",
    area: "Area B – Industrial Estate", division: "East Industrial", category: "Industrial",
    previousReading: 82100, currentReading: 84560, expectedKwh: 2490, areaAvgKwh: 2480,
    historyKwh: [2470, 2485, 2500, 2475, 2495, 2460], status: "Verified",
    anomalyNote: "Nominal operation.",
    meterIssue: "Normal",
  },
  {
    id: "CON-1024", regNo: "REG-WS-31229", meterId: "MTR-9024", areaId: "AREA-E",
    area: "Area E – Riverfront", division: "West Suburban", category: "Municipal",
    previousReading: 19400, currentReading: 19980, expectedKwh: 560, areaAvgKwh: 540,
    historyKwh: [550, 565, 558, 545, 570, 580], status: "Verified",
    anomalyNote: "Normal street-lighting load.",
    meterIssue: "Normal",
  },
];

const INITIAL_TRANSFORMERS = [
  { id: "TRF-NM-01", location: "Area A – Central Hub Substation", areaId: "AREA-A", division: "North Metro", capacityKva: 2500, currentLoadKva: 2290, peakLoadKva: 2410, status: "Active", voltageKv: 33, oilTempC: 68 },
  { id: "TRF-NM-02", location: "Area F – Old Town Feeder 2", areaId: "AREA-F", division: "North Metro", capacityKva: 1000, currentLoadKva: 760, peakLoadKva: 840, status: "Active", voltageKv: 11, oilTempC: 54 },
  { id: "TRF-NM-03", location: "Area I – University Campus Node", areaId: "AREA-I", division: "North Metro", capacityKva: 1250, currentLoadKva: 820, peakLoadKva: 945, status: "Active", voltageKv: 11, oilTempC: 52 },
  { id: "TRF-NM-04", location: "Area A – Metro Reserve Bay", areaId: "AREA-A", division: "North Metro", capacityKva: 1500, currentLoadKva: 0, peakLoadKva: 1120, status: "Inactive", voltageKv: 33, oilTempC: 29 },
  { id: "TRF-EI-01", location: "Area B – Industrial Block A", areaId: "AREA-B", division: "East Industrial", capacityKva: 3150, currentLoadKva: 2910, peakLoadKva: 3060, status: "Active", voltageKv: 33, oilTempC: 74 },
  { id: "TRF-EI-02", location: "Area D – Tech Park Tower West", areaId: "AREA-D", division: "East Industrial", capacityKva: 2000, currentLoadKva: 1840, peakLoadKva: 1930, status: "Active", voltageKv: 33, oilTempC: 66 },
  { id: "TRF-EI-03", location: "Area J – Logistics Yard 4", areaId: "AREA-J", division: "East Industrial", capacityKva: 1000, currentLoadKva: 640, peakLoadKva: 790, status: "Active", voltageKv: 11, oilTempC: 49 },
  { id: "TRF-EI-04", location: "Area B – Foundry Line Backup", areaId: "AREA-B", division: "East Industrial", capacityKva: 1600, currentLoadKva: 410, peakLoadKva: 1380, status: "Maintenance", voltageKv: 33, oilTempC: 36 },
  { id: "TRF-SC-01", location: "Area C – Harbor View Pier", areaId: "AREA-C", division: "South Coastal", capacityKva: 1600, currentLoadKva: 1210, peakLoadKva: 1345, status: "Active", voltageKv: 11, oilTempC: 57 },
  { id: "TRF-SC-02", location: "Area G – Airport Terminal East", areaId: "AREA-G", division: "South Coastal", capacityKva: 2500, currentLoadKva: 2150, peakLoadKva: 2280, status: "Active", voltageKv: 33, oilTempC: 65 },
  { id: "TRF-SC-03", location: "Area C – Coastal Relay 3", areaId: "AREA-C", division: "South Coastal", capacityKva: 750, currentLoadKva: 0, peakLoadKva: 590, status: "Maintenance", voltageKv: 11, oilTempC: 31 },
  { id: "TRF-WS-01", location: "Area E – Riverfront Sector 1", areaId: "AREA-E", division: "West Suburban", capacityKva: 1000, currentLoadKva: 690, peakLoadKva: 785, status: "Active", voltageKv: 11, oilTempC: 51 },
  { id: "TRF-WS-02", location: "Area H – Green Valley Park", areaId: "AREA-H", division: "West Suburban", capacityKva: 630, currentLoadKva: 385, peakLoadKva: 470, status: "Active", voltageKv: 11, oilTempC: 45 },
  { id: "TRF-WS-03", location: "Area E – Bridge Crossing Feeder", areaId: "AREA-E", division: "West Suburban", capacityKva: 800, currentLoadKva: 715, peakLoadKva: 760, status: "Active", voltageKv: 11, oilTempC: 63 },
].map((trf, idx) => {
  const basePct = trf.capacityKva > 0 ? trf.currentLoadKva / trf.capacityKva : 0;
  const trend = Array.from({ length: 12 }, (_, h) => {
    const label = `${String(h * 2).padStart(2, "0")}:00`;
    if (trf.status === "Inactive") return { label, loadPct: 0, loadKva: 0 };
    const curve = 0.68 + Math.sin((h / 11) * Math.PI) * 0.36;
    const val = Math.min(100, Math.max(8, Math.round(basePct * 100 * curve * (0.94 + seeded(idx * 23 + h) * 0.12))));
    return { label, loadPct: val, loadKva: Math.round((trf.capacityKva * val) / 100) };
  });
  return { ...trf, trend };
});

const INITIAL_TRANSFERS = [
  {
    id: "RPT-2026-104",
    fileName: "north_metro_monthly_consumption_dec2026.csv",
    category: "Consumption Report",
    sendingDept: "Grid Analytics & Monitoring Cell",
    receivingDept: "Chief Engineer Office (Higher Authority)",
    subject: "December 2026 Monthly Consumption Summary – North Metro",
    description: "Consolidated daily and weekly consumption aggregates across Areas A, F, and I with variance commentary.",
    attachmentSize: "148 KB",
    fileType: "text/csv",
    status: "Acknowledged",
    createdAt: "2026-12-18 10:40",
    previewText: "Area,Division,Consumers,Total_kWh,Peak_kW\nArea A - Central Hub,North Metro,6420,2895000,5420\nArea F - Old Town,North Metro,5340,1767000,3420\nArea I - University Belt,North Metro,3120,1254000,2490",
  },
  {
    id: "RPT-2026-105",
    fileName: "east_industrial_overload_brief.pdf",
    category: "Transformer Analysis Report",
    sendingDept: "Grid Analytics & Monitoring Cell",
    receivingDept: "Transformer Maintenance Unit",
    subject: "High Load Factor Review: TRF-NM-01, TRF-EI-01 & TRF-EI-02",
    description: "Units operating above 85% safe threshold during afternoon and evening peaks. Recommended load redistribution plan attached.",
    attachmentSize: "412 KB",
    fileType: "application/pdf",
    status: "Received",
    createdAt: "2026-12-19 15:12",
    previewText: "Transformer Report Summary (DEMO DATA): TRF-EI-01 at 92.4% load, TRF-EI-02 at 92.0% load, TRF-NM-01 at 91.6% load. Preventive inspection scheduled.",
  },
  {
    id: "RPT-2026-106",
    fileName: "consumption_gap_audit_queue_w50.csv",
    category: "Abnormal Consumption Report",
    sendingDept: "Grid Analytics & Monitoring Cell",
    receivingDept: "Metering & Vigilance Wing",
    subject: "Cycle 50 Consumption Gap & Meter Health Verification List",
    description: "Neutral review queue listing records showing unexplained drops, repeated zero readings, or missing intervals requiring field checks.",
    attachmentSize: "96 KB",
    fileType: "text/csv",
    status: "Sent",
    createdAt: "2026-12-20 09:05",
    previewText: "Consumer_ID,Meter_ID,Gap_kWh,Indicator,Status\nCON-1002,MTR-9002,2650,Repeated Identical Readings,Investigation Required\nCON-1010,MTR-9010,1920,Missing Readings,Investigation Required\nCON-1012,MTR-9012,2180,Unusual Fluctuations,New Alert",
  },
];

export function createInitialDemoDataset() {
  const { areas, weather } = buildWeatherAndDailyRecords();
  return {
    version: "1.0.0",
    isDemoData: true,
    generatedAt: "2026-12-20T13:20:00Z",
    profile: { ...DEFAULT_PROFILE },
    settings: { ...DEFAULT_SETTINGS },
    areas,
    weather,
    consumers: INITIAL_CONSUMERS.map((c) => ({ ...c, historyKwh: [...c.historyKwh] })),
    transformers: INITIAL_TRANSFORMERS.map((t) => ({ ...t, trend: [...t.trend] })),
    transfers: INITIAL_TRANSFERS.map((r) => ({ ...r })),
  };
}
