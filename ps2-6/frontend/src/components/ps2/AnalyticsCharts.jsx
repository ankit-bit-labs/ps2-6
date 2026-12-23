import React, { useState, useId } from "react";
import { formatNumber } from "../../utils/analyticsUtils.js";

function niceMax(val) {
  if (!val || val <= 0) return 10;
  const exp = Math.floor(Math.log10(val));
  const frac = val / Math.pow(10, exp);
  let nice = 10;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else if (frac <= 7.5) nice = 7.5;
  return nice * Math.pow(10, exp);
}

function buildTicks(maxVal, count = 4) {
  const step = maxVal / count;
  return Array.from({ length: count + 1 }, (_, i) => Number((step * i).toFixed(2)));
}

function formatAxisTick(v) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return String(Number(v.toFixed(1)));
}

// 1. Area Trend Chart (gradient SVG fill + hover crosshair tooltip)
export function AreaTrendChart({
  data = [],
  valueKey = "value",
  labelKey = "label",
  unit = "kWh",
  color = "var(--pm-info)",
  secondaryColor = "var(--pm-surface-active)",
  height = 260,
  seriesName = "Consumption",
  emptyText = "No data available for this selection.",
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const gradId = useId().replace(/:/g, "");

  if (!data.length) {
    return <div className="empty-state">{emptyText}</div>;
  }

  const width = 760;
  const pad = { top: 20, right: 20, bottom: 34, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = data.map((d) => Number(d[valueKey]) || 0);
  const maxVal = niceMax(Math.max(...vals, 1) * 1.08);
  const ticks = buildTicks(maxVal, 4);

  const points = data.map((d, i) => {
    const x = data.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW;
    const y = pad.top + plotH - ((Number(d[valueKey]) || 0) / maxVal) * plotH;
    return { x, y, raw: d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const xStep = Math.max(1, Math.ceil(data.length / 8));
  const activePt = hoverIdx !== null ? points[hoverIdx] : null;
  const tooltipLeft = activePt ? (activePt.x / width > 0.62 ? undefined : `${(activePt.x / width) * 100 + 2}%`) : undefined;
  const tooltipRight = activePt ? (activePt.x / width > 0.62 ? `${100 - (activePt.x / width) * 100 + 2}%` : undefined) : undefined;

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <div className="chart-svg-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={`${seriesName} area chart`}>
          <defs>
            <linearGradient id={`areaGrad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.42" />
              <stop offset="65%" stopColor={secondaryColor} stopOpacity="0.12" />
              <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={`lineGrad-${gradId}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={secondaryColor} />
              <stop offset="100%" stopColor={color} />
            </linearGradient>
          </defs>

          {ticks.map((t) => {
            const y = pad.top + plotH - (t / maxVal) * plotH;
            return (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-grid-line" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                  {formatAxisTick(t)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill={`url(#areaGrad-${gradId})`} />
          <path d={linePath} fill="none" stroke={`url(#lineGrad-${gradId})`} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

          {data.map((d, i) => {
            if (i % xStep !== 0 && i !== data.length - 1) return null;
            return (
              <text key={i} x={points[i].x} y={height - 10} textAnchor="middle" className="chart-axis-text">
                {d[labelKey]}
              </text>
            );
          })}

          {activePt && (
            <g>
              <line x1={activePt.x} x2={activePt.x} y1={pad.top} y2={pad.top + plotH} stroke="color-mix(in srgb, var(--pm-info) 45%, transparent)" strokeDasharray="4 4" />
              <circle cx={activePt.x} cy={activePt.y} r="6" fill="var(--pm-bg)" stroke={color} strokeWidth="2.5" />
            </g>
          )}

          {points.map((p, i) => {
            const slotW = data.length === 1 ? plotW : plotW / (data.length - 1);
            return (
              <rect
                key={i}
                x={p.x - slotW / 2}
                y={pad.top}
                width={slotW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onTouchStart={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {activePt && (
          <div className="chart-tooltip" style={{ left: tooltipLeft, right: tooltipRight }}>
            <div className="tooltip-title">{activePt.raw[labelKey]}</div>
            <div className="tooltip-row">
              <span className="tooltip-row-label">
                <span className="legend-dot" style={{ background: color }} />
                {seriesName}
              </span>
              <span className="tooltip-row-val">
                {formatNumber(activePt.raw[valueKey], activePt.raw[valueKey] < 100 ? 2 : 0)} {unit}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-line" style={{ background: color }} />
          {seriesName} ({unit})
        </span>
      </div>
    </div>
  );
}

// 2. Multi-Series Line Chart (Deep Analysis & Peak Demand Comparison)
export function MultiLineChart({
  labels = [],
  series = [], // [{ id, name, color, values: number[] }]
  unit = "MW",
  height = 310,
  emptyText = "Select at least one area to display the comparison chart.",
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!labels.length || !series.length) {
    return <div className="empty-state">{emptyText}</div>;
  }

  const width = 800;
  const pad = { top: 20, right: 24, bottom: 34, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = series.flatMap((s) => s.values.map((v) => Number(v) || 0));
  const maxVal = niceMax(Math.max(...allVals, 1) * 1.08);
  const ticks = buildTicks(maxVal, 4);
  const xStep = Math.max(1, Math.ceil(labels.length / 8));

  const getX = (i) => (labels.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (labels.length - 1)) * plotW);
  const getY = (v) => pad.top + plotH - ((Number(v) || 0) / maxVal) * plotH;

  const activeX = hoverIdx !== null ? getX(hoverIdx) : null;
  const flipLeft = activeX !== null && activeX / width > 0.6;

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <div className="chart-svg-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Multi-area comparison line chart">
          {ticks.map((t) => {
            const y = getY(t);
            return (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-grid-line" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                  {formatAxisTick(t)}
                </text>
              </g>
            );
          })}

          {labels.map((lbl, i) => {
            if (i % xStep !== 0 && i !== labels.length - 1) return null;
            return (
              <text key={i} x={getX(i)} y={height - 10} textAnchor="middle" className="chart-axis-text">
                {lbl}
              </text>
            );
          })}

          {series.map((s) => {
            const path = s.values
              .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
              .join(" ");
            return (
              <path
                key={s.id}
                d={path}
                fill="none"
                stroke={s.color}
                strokeWidth="2.3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}

          {hoverIdx !== null && (
            <g>
              <line x1={activeX} x2={activeX} y1={pad.top} y2={pad.top + plotH} stroke="color-mix(in srgb, var(--pm-border) 45%, transparent)" strokeDasharray="4 4" />
              {series.map((s) => (
                <circle
                  key={s.id}
                  cx={activeX}
                  cy={getY(s.values[hoverIdx])}
                  r="4.5"
                  fill="var(--pm-bg)"
                  stroke={s.color}
                  strokeWidth="2"
                />
              ))}
            </g>
          )}

          {labels.map((_, i) => {
            const slotW = labels.length === 1 ? plotW : plotW / (labels.length - 1);
            return (
              <rect
                key={i}
                x={getX(i) - slotW / 2}
                y={pad.top}
                width={slotW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onTouchStart={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {hoverIdx !== null && (
          <div
            className="chart-tooltip"
            style={{
              left: flipLeft ? undefined : `${(activeX / width) * 100 + 2}%`,
              right: flipLeft ? `${100 - (activeX / width) * 100 + 2}%` : undefined,
            }}
          >
            <div className="tooltip-title">{labels[hoverIdx]}</div>
            {series.map((s) => (
              <div className="tooltip-row" key={s.id}>
                <span className="tooltip-row-label">
                  <span className="legend-dot" style={{ background: s.color }} />
                  {s.name}
                </span>
                <span className="tooltip-row-val">
                  {formatNumber(s.values[hoverIdx], unit === "MW" ? 2 : 0)} {unit}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.id} className="legend-item">
            <span className="legend-line" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

// 3. Grouped Bar Chart (Area/Division Comparisons & Expected vs Recorded Gaps)
export function GroupedBarChart({
  data = [], // [{ label, ...values }]
  bars = [], // [{ key, name, color }]
  unit = "kWh",
  height = 270,
  emptyText = "No comparison data available.",
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data.length || !bars.length) {
    return <div className="empty-state">{emptyText}</div>;
  }

  const width = 780;
  const pad = { top: 20, right: 20, bottom: 42, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = data.flatMap((d) => bars.map((b) => Math.max(0, Number(d[b.key]) || 0)));
  const maxVal = niceMax(Math.max(...allVals, 1) * 1.1);
  const ticks = buildTicks(maxVal, 4);

  const groupW = plotW / data.length;
  const innerGap = 4;
  const maxBarW = Math.min(34, (groupW - 14 - innerGap * (bars.length - 1)) / bars.length);
  const totalGroupBarsW = maxBarW * bars.length + innerGap * (bars.length - 1);

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <div className="chart-svg-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Grouped bar comparison chart">
          {ticks.map((t) => {
            const y = pad.top + plotH - (t / maxVal) * plotH;
            return (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-grid-line" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                  {formatAxisTick(t)}
                </text>
              </g>
            );
          })}

          {data.map((d, gIdx) => {
            const gx = pad.left + gIdx * groupW;
            const startX = gx + (groupW - totalGroupBarsW) / 2;
            const isActive = hoverIdx === gIdx;

            return (
              <g
                key={gIdx}
                onMouseEnter={() => setHoverIdx(gIdx)}
                onTouchStart={() => setHoverIdx(gIdx)}
              >
                <rect
                  x={gx + 2}
                  y={pad.top}
                  width={groupW - 4}
                  height={plotH}
                  rx="6"
                  fill={isActive ? "color-mix(in srgb, var(--pm-info) 8%, transparent)" : "transparent"}
                />
                {bars.map((b, bIdx) => {
                  const val = Math.max(0, Number(d[b.key]) || 0);
                  const bh = Math.max(2, (val / maxVal) * plotH);
                  const bx = startX + bIdx * (maxBarW + innerGap);
                  const by = pad.top + plotH - bh;
                  return (
                    <rect
                      key={b.key}
                      x={bx}
                      y={by}
                      width={Math.max(4, maxBarW)}
                      height={bh}
                      rx="4"
                      fill={d.barColor || b.color}
                      opacity={hoverIdx === null || isActive ? 0.92 : 0.45}
                    />
                  );
                })}
                <text
                  x={gx + groupW / 2}
                  y={height - 14}
                  textAnchor="middle"
                  className="chart-axis-text"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hoverIdx !== null && data[hoverIdx] && (
          <div
            className="chart-tooltip"
            style={{
              left: hoverIdx / data.length > 0.58 ? undefined : `${((pad.left + (hoverIdx + 0.5) * groupW) / width) * 100}%`,
              right: hoverIdx / data.length > 0.58 ? `${100 - ((pad.left + (hoverIdx + 0.5) * groupW) / width) * 100}%` : undefined,
            }}
          >
            <div className="tooltip-title">{data[hoverIdx].fullLabel || data[hoverIdx].label}</div>
            {bars.map((b) => (
              <div className="tooltip-row" key={b.key}>
                <span className="tooltip-row-label">
                  <span className="legend-dot" style={{ background: b.color }} />
                  {b.name}
                </span>
                <span className="tooltip-row-val">
                  {formatNumber(data[hoverIdx][b.key], unit === "MW" ? 2 : 0)} {unit}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="chart-legend">
        {bars.map((b) => (
          <span key={b.key} className="legend-item">
            <span className="legend-dot" style={{ background: b.color }} />
            {b.name} ({unit})
          </span>
        ))}
      </div>
    </div>
  );
}

// 4. Dual Axis Weather vs Electricity Demand Comparison Chart
export function DualAxisWeatherChart({ data = [], height = 300 }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data.length) return <div className="empty-state">No weather correlation data available.</div>;

  const width = 800;
  const pad = { top: 22, right: 56, bottom: 34, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const demands = data.map((d) => d.demandMw);
  const temps = data.map((d) => d.temperature);
  const dMin = Math.floor(Math.min(...demands) * 0.9);
  const dMax = Math.ceil(Math.max(...demands) * 1.08);
  const tMin = Math.floor(Math.min(...temps) - 2);
  const tMax = Math.ceil(Math.max(...temps) + 2);

  const getX = (i) => (data.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW);
  const getYD = (v) => pad.top + plotH - ((v - dMin) / Math.max(1, dMax - dMin)) * plotH;
  const getYT = (v) => pad.top + plotH - ((v - tMin) / Math.max(1, tMax - tMin)) * plotH;

  const demandPath = data.map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getYD(d.demandMw).toFixed(1)}`).join(" ");
  const tempPath = data.map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getYT(d.temperature).toFixed(1)}`).join(" ");

  const xStep = Math.max(1, Math.ceil(data.length / 8));
  const activePt = hoverIdx !== null ? data[hoverIdx] : null;
  const activeX = hoverIdx !== null ? getX(hoverIdx) : 0;

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <div className="chart-svg-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Temperature vs Electricity Demand chart">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = pad.top + plotH - f * plotH;
            const dVal = (dMin + f * (dMax - dMin)).toFixed(1);
            const tVal = (tMin + f * (tMax - tMin)).toFixed(0);
            return (
              <g key={f}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-grid-line" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text" style={{ fill: "var(--pm-info)" }}>
                  {dVal}
                </text>
                <text x={width - pad.right + 8} y={y + 4} textAnchor="start" className="chart-axis-text" style={{ fill: "var(--pm-warning)" }}>
                  {tVal}°C
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            if (i % xStep !== 0 && i !== data.length - 1) return null;
            return (
              <text key={i} x={getX(i)} y={height - 10} textAnchor="middle" className="chart-axis-text">
                {d.label}
              </text>
            );
          })}

          <path d={demandPath} fill="none" stroke="var(--pm-info)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d={tempPath} fill="none" stroke="var(--pm-warning)" strokeWidth="2.3" strokeDasharray="6 3" strokeLinejoin="round" />

          {hoverIdx !== null && (
            <g>
              <line x1={activeX} x2={activeX} y1={pad.top} y2={pad.top + plotH} stroke="color-mix(in srgb, var(--pm-border) 40%, transparent)" strokeDasharray="4 4" />
              <circle cx={activeX} cy={getYD(activePt.demandMw)} r="5" fill="var(--pm-bg)" stroke="var(--pm-info)" strokeWidth="2" />
              <circle cx={activeX} cy={getYT(activePt.temperature)} r="5" fill="var(--pm-bg)" stroke="var(--pm-warning)" strokeWidth="2" />
            </g>
          )}

          {data.map((_, i) => {
            const slotW = plotW / Math.max(1, data.length - 1);
            return (
              <rect
                key={i}
                x={getX(i) - slotW / 2}
                y={pad.top}
                width={slotW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onTouchStart={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {activePt && (
          <div
            className="chart-tooltip"
            style={{
              left: activeX / width > 0.6 ? undefined : `${(activeX / width) * 100 + 2}%`,
              right: activeX / width > 0.6 ? `${100 - (activeX / width) * 100 + 2}%` : undefined,
            }}
          >
            <div className="tooltip-title">{activePt.label}</div>
            <div className="tooltip-row">
              <span className="tooltip-row-label">
                <span className="legend-dot" style={{ background: "var(--pm-info)" }} />
                Peak Demand
              </span>
              <span className="tooltip-row-val">{activePt.demandMw.toFixed(2)} MW</span>
            </div>
            <div className="tooltip-row">
              <span className="tooltip-row-label">
                <span className="legend-dot" style={{ background: "var(--pm-warning)" }} />
                Temperature
              </span>
              <span className="tooltip-row-val">{activePt.temperature.toFixed(1)} °C</span>
            </div>
            <div className="tooltip-row">
              <span className="tooltip-row-label">Humidity</span>
              <span className="tooltip-row-val">{activePt.humidity}%</span>
            </div>
          </div>
        )}
      </div>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-line" style={{ background: "var(--pm-info)" }} />
          Peak Electricity Demand (MW, left axis)
        </span>
        <span className="legend-item">
          <span className="legend-line" style={{ background: "var(--pm-warning)" }} />
          Temperature (°C, right axis)
        </span>
      </div>
    </div>
  );
}

// 5. Horizontal Load Bars with Safe Operating Threshold Marker (Transformers)
export function TransformerLoadBars({ items = [], threshold = 85, onSelect }) {
  if (!items.length) return <div className="empty-state">No transformers match this filter.</div>;

  return (
    <div className="load-bar-list">
      {items.map((item) => {
        const pct = item.loadPct;
        const barColor =
          item.status === "Inactive"
            ? "var(--pm-faint)"
            : item.status === "Maintenance"
            ? "var(--pm-info)"
            : pct >= threshold
            ? "var(--pm-danger)"
            : pct >= threshold - 12
            ? "var(--pm-warning)"
            : "var(--pm-success)";

        return (
          <div
            key={item.id}
            className="load-bar-row"
            style={{ cursor: onSelect ? "pointer" : "default" }}
            onClick={() => onSelect && onSelect(item)}
          >
            <div className="load-bar-meta">
              <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                {item.id}{" "}
                <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                  · {item.location}
                </span>
              </span>
              <span className="tabular" style={{ color: barColor, fontWeight: 600 }}>
                {pct}% ({formatNumber(item.currentLoadKva)} / {formatNumber(item.capacityKva)} kVA)
              </span>
            </div>
            <div className="load-bar-track">
              <div
                className="load-bar-fill"
                style={{ width: `${Math.min(100, pct)}%`, background: barColor }}
              />
              <div
                className="load-threshold-mark"
                style={{ left: `${Math.min(99, threshold)}%` }}
                title={`Safe threshold: ${threshold}%`}
              />
            </div>
          </div>
        );
      })}
      <div className="chart-legend" style={{ marginTop: 6 }}>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "var(--pm-success)" }} /> Normal
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "var(--pm-warning)" }} /> High Load
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "var(--pm-danger)" }} /> Exceeds Threshold ({threshold}%)
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "var(--pm-info)" }} /> Maintenance
        </span>
      </div>
    </div>
  );
}
