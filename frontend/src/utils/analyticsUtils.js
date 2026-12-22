// Pure calculation helpers for Power Monitor – Analytics Portal

export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "0";
  }
  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatEnergy(kwhValue, unit = "kWh") {
  const num = Number(kwhValue) || 0;
  if (unit === "MWh") {
    return {
      value: formatNumber(num / 1000, num / 1000 >= 100 ? 1 : 2),
      raw: num / 1000,
      unit: "MWh",
    };
  }
  return {
    value: formatNumber(Math.round(num), 0),
    raw: num,
    unit: "kWh",
  };
}

export function formatDemand(kwValue, unit = "MW") {
  const num = Number(kwValue) || 0;
  if (unit === "MW") {
    return {
      value: formatNumber(num / 1000, 2),
      raw: num / 1000,
      unit: "MW",
    };
  }
  return {
    value: formatNumber(Math.round(num), 0),
    raw: num,
    unit: "kW",
  };
}

// Categorize an area based on its total consumption relative to grid thresholds
export function getConsumptionCategory(totalDailyAvgKwh) {
  if (totalDailyAvgKwh >= 95000) {
    return { key: "very-high", label: "Very High Consumption", shortLabel: "Very High", color: "var(--pm-danger)", cssClass: "status-red" };
  }
  if (totalDailyAvgKwh >= 65000) {
    return { key: "high", label: "High Consumption", shortLabel: "High", color: "var(--pm-warning)", cssClass: "status-orange" };
  }
  if (totalDailyAvgKwh >= 40000) {
    return { key: "medium", label: "Medium Consumption", shortLabel: "Medium", color: "var(--pm-warning)", cssClass: "status-yellow" };
  }
  return { key: "low", label: "Low Consumption", shortLabel: "Low", color: "var(--pm-success)", cssClass: "status-green" };
}

export function enrichAreas(areas, timeframe = "daily", rangeDays = 30) {
  return areas.map((area) => {
    const rawSeries =
      timeframe === "weekly"
        ? area.weekly
        : timeframe === "monthly"
        ? area.monthly
        : timeframe === "yearly"
        ? area.yearly
        : area.daily.slice(-Math.max(5, Math.min(30, rangeDays)));

    const totalKwh = rawSeries.reduce((sum, pt) => sum + pt.consumptionKwh, 0);
    const avgKwh = rawSeries.length ? totalKwh / rawSeries.length : 0;
    const maxDemandKw = rawSeries.reduce((m, pt) => Math.max(m, pt.peakDemandKw), 0);
    const minDemandKw = rawSeries.reduce(
      (m, pt) => Math.min(m, pt.minDemandKw),
      rawSeries.length ? rawSeries[0].minDemandKw : 0
    );
    const avgDailyKwh =
      area.daily.reduce((sum, pt) => sum + pt.consumptionKwh, 0) / Math.max(1, area.daily.length);
    const category = getConsumptionCategory(avgDailyKwh);

    return {
      ...area,
      series: rawSeries,
      totalKwh,
      avgKwh,
      avgDailyKwh,
      maxDemandKw,
      minDemandKw,
      category,
    };
  });
}

// Aggregate total consumption series across selected areas
export function aggregateSeries(areas, timeframe = "daily", rangeDays = 30) {
  if (!areas.length) return [];
  const sampleSeries =
    timeframe === "weekly"
      ? areas[0].weekly
      : timeframe === "monthly"
      ? areas[0].monthly
      : timeframe === "yearly"
      ? areas[0].yearly
      : areas[0].daily.slice(-Math.max(5, Math.min(30, rangeDays)));

  return sampleSeries.map((refPt, idx) => {
    let consumptionKwh = 0;
    let peakDemandKw = 0;
    let minDemandKw = 0;
    areas.forEach((a) => {
      const s =
        timeframe === "weekly"
          ? a.weekly
          : timeframe === "monthly"
          ? a.monthly
          : timeframe === "yearly"
          ? a.yearly
          : a.daily.slice(-Math.max(5, Math.min(30, rangeDays)));
      const pt = s[idx];
      if (pt) {
        consumptionKwh += pt.consumptionKwh;
        peakDemandKw += pt.peakDemandKw;
        minDemandKw += pt.minDemandKw;
      }
    });
    return {
      date: refPt.date,
      label: refPt.label,
      consumptionKwh,
      peakDemandKw,
      minDemandKw,
      avgDemandKw: Math.round(peakDemandKw * 0.72),
    };
  });
}

// Analyze a consumer record neutrally (no auto-labeling as fraud)
export function analyzeConsumer(consumer) {
  const recordedKwh = Math.max(0, consumer.currentReading - consumer.previousReading);
  const gapKwh = consumer.expectedKwh - recordedKwh;
  const gapPct = consumer.expectedKwh > 0 ? (gapKwh / consumer.expectedKwh) * 100 : 0;
  const history = consumer.historyKwh || [];
  const nonNullHistory = history.filter((v) => v !== null && v !== undefined);
  const zeroCount = nonNullHistory.filter((v) => v === 0).length;
  const missingCount = history.filter((v) => v === null || v === undefined).length;

  let anomalyIndicator = "Normal Pattern";
  let severity = "normal"; // normal | warning | critical

  if (zeroCount >= 2) {
    anomalyIndicator = "Repeated Zero Consumption";
    severity = "critical";
  } else if (gapPct >= 40) {
    anomalyIndicator = "Sudden Unexpected Reduction";
    severity = "critical";
  } else if (gapPct <= -35) {
    anomalyIndicator = "Unexpected Consumption Increase";
    severity = "warning";
  } else if (missingCount > 0) {
    anomalyIndicator = "Irregular Reading Pattern";
    severity = "warning";
  } else if (Math.abs(gapPct) >= 22) {
    anomalyIndicator = "Unexplained Consumption Gap";
    severity = "warning";
  }

  let meterHealth = "Normal Readings";
  let meterHealthType = "normal";
  if (consumer.meterIssue && consumer.meterIssue !== "Normal") {
    meterHealth = consumer.meterIssue;
    meterHealthType =
      consumer.meterIssue === "Repeated Identical Readings" ||
      consumer.meterIssue === "No Change Over Multiple Periods" ||
      consumer.meterIssue === "Missing Readings"
        ? "possible-fault"
        : "inspect";
  }

  return {
    ...consumer,
    recordedKwh,
    gapKwh,
    gapPct: Number(gapPct.toFixed(1)),
    anomalyIndicator,
    severity,
    isSuspicious: severity !== "normal",
    meterHealth,
    meterHealthType,
  };
}

export function getTransformerLoadPercent(transformer) {
  if (!transformer.capacityKva || transformer.status === "Inactive") return 0;
  return Number(((transformer.currentLoadKva / transformer.capacityKva) * 100).toFixed(1));
}

export function getTransformerAlertState(transformer, threshold = 85) {
  const loadPct = getTransformerLoadPercent(transformer);
  if (transformer.status === "Inactive") {
    return { loadPct, isAlert: false, label: "Inactive", cssClass: "status-muted" };
  }
  if (transformer.status === "Maintenance") {
    return { loadPct, isAlert: false, label: "Maintenance", cssClass: "status-cyan" };
  }
  if (loadPct >= threshold) {
    return { loadPct, isAlert: true, label: "Overload Warning", cssClass: "status-red" };
  }
  if (loadPct >= threshold - 12) {
    return { loadPct, isAlert: false, label: "High Load", cssClass: "status-yellow" };
  }
  return { loadPct, isAlert: false, label: "Normal", cssClass: "status-green" };
}

export function computePearsonCorrelation(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (!denom) return 0;
  return Number((num / denom).toFixed(2));
}

export function downloadTextFile(filename, content, mimeType = "text/csv;charset=utf-8;") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getStatusCssClass(status) {
  switch (status) {
    case "Verified":
    case "Acknowledged":
    case "Active":
    case "Normal":
      return "status-green";
    case "Under Review":
    case "Sent":
    case "Received":
    case "High Load":
      return "status-yellow";
    case "Investigation Required":
    case "New Alert":
    case "Overload Warning":
      return "status-red";
    case "Maintenance":
    case "Uploaded":
      return "status-cyan";
    case "False Positive":
    case "Draft":
    case "Inactive":
    default:
      return "status-muted";
  }
}
