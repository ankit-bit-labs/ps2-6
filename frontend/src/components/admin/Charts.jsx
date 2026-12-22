// ============================================================================
// Interactive Pure SVG Data Visualization Charts
// No external charting library — responsive viewBox + hover tooltips
// ============================================================================

import { useState } from 'react';
import { formatNumber } from '../../utils/authority/calculations.js';

export function DonutChart({ segments, centerValue, centerLabel }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const total = segments.reduce((s, seg) => s + seg.value, 0) || 1;
  const radius = 64;
  const stroke = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="donut-layout">
      <div className="donut-svg-wrap">
        <svg viewBox="0 0 176 176" width="176" height="176" role="img" aria-label={centerLabel}>
          <circle
            cx="88"
            cy="88"
            r={radius}
            fill="none"
            stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)"
            strokeWidth={stroke}
          />
          {segments.map((seg, idx) => {
            const pct = seg.value / total;
            const dash = pct * circumference;
            const offset = -cumulativeOffset;
            cumulativeOffset += dash;
            const isHovered = hoveredIdx === idx;
            return (
              <circle
                key={seg.label}
                cx="88"
                cy="88"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? stroke + 4 : stroke}
                strokeDasharray={`${Math.max(dash - 2, 0)} ${circumference}`}
                strokeDashoffset={offset}
                transform="rotate(-90 88 88)"
                style={{
                  transition: 'stroke-width 150ms ease, opacity 150ms ease',
                  opacity: hoveredIdx !== null && !isHovered ? 0.5 : 1,
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>
        <div className="donut-center">
          <div className="donut-center-value">
            {hoveredIdx !== null
              ? `${Math.round((segments[hoveredIdx].value / total) * 100)}%`
              : centerValue}
          </div>
          <div className="donut-center-label">
            {hoveredIdx !== null ? segments[hoveredIdx].label : centerLabel}
          </div>
        </div>
      </div>

      <div className="donut-legend">
        {segments.map((seg, idx) => {
          const pct = ((seg.value / total) * 100).toFixed(1);
          return (
            <div
              key={seg.label}
              className="legend-row"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <div className="legend-left">
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: seg.color,
                    flexShrink: 0,
                  }}
                />
                <span>{seg.label}</span>
              </div>
              <div className="legend-right" style={{ color: seg.color }}>
                {seg.value} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({pct}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AreaLineChart({
  points,
  height = 250,
  mode = 'area',
  showComparison = true,
  accentColor = 'var(--pm-info)',
  unitLabel = 'kWh',
  valueFormatter = formatNumber,
  valueKey = 'value',
  prevKey = 'prev',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 720;
  const h = height;
  const pad = { top: 20, right: 20, bottom: 34, left: 62 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  if (!points || !points.length) {
    return <div className="empty-state">No data points available.</div>;
  }

  const allVals = points.flatMap((p) => {
    const arr = [Number(p[valueKey]) || 0];
    if (showComparison && p[prevKey] != null) arr.push(Number(p[prevKey]) || 0);
    return arr;
  });
  const maxVal = Math.max(...allVals, 1) * 1.12;
  const minVal = Math.max(0, Math.min(...allVals) * 0.82);
  const range = Math.max(maxVal - minVal, 1);

  const getX = (i) =>
    points.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (points.length - 1)) * plotW;
  const getY = (v) => pad.top + plotH - ((v - minVal) / range) * plotH;

  const mainPath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[valueKey]).toFixed(1)}`)
    .join(' ');

  const areaPath = `${mainPath} L ${getX(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(
    1
  )} L ${getX(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const prevPath =
    showComparison && points[0][prevKey] != null
      ? points
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[prevKey]).toFixed(1)}`)
          .join(' ')
      : null;

  const gridLines = [0, 0.25, 0.5, 0.75, 1];
  const gradientId = `areaGrad_${valueKey}_${accentColor.replace('#', '')}`;

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const hoveredPctX = hoverIdx !== null ? (getX(hoverIdx) / w) * 100 : 0;
  const hoveredPctY = hoverIdx !== null ? (getY(hovered[valueKey]) / h) * 100 : 0;

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={`Trend chart in ${unitLabel}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid & Y axis labels */}
        {gridLines.map((t) => {
          const val = minVal + range * t;
          const y = getY(val);
          const display =
            val >= 1000000
              ? `${(val / 1000000).toFixed(1)}M`
              : val >= 1000
              ? `${(val / 1000).toFixed(0)}k`
              : val.toFixed(unitLabel === 'MW' ? 0 : 0);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={w - pad.right}
                y1={y}
                y2={y}
                stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)"
                strokeDasharray="3 4"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--pm-muted)"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
              >
                {display}
              </text>
            </g>
          );
        })}

        {/* Comparison dashed line */}
        {prevPath && (
          <path
            d={prevPath}
            fill="none"
            stroke="color-mix(in srgb, var(--pm-sidebar-text) 48%, transparent)"
            strokeWidth="1.8"
            strokeDasharray="5 5"
          />
        )}

        {/* Area fill */}
        {mode === 'area' && <path d={areaPath} fill={`url(#${gradientId})`} />}

        {/* Main line */}
        <path d={mainPath} fill="none" stroke={accentColor} strokeWidth="2.6" strokeLinejoin="round" />

        {/* Hover crosshair */}
        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="color-mix(in srgb, var(--pm-info) 45%, transparent)"
            strokeDasharray="3 3"
          />
        )}

        {/* Data points & hit zones */}
        {points.map((pt, i) => {
          const cx = getX(i);
          const cy = getY(pt[valueKey]);
          const isH = hoverIdx === i;
          return (
            <g key={pt.label}>
              <circle
                cx={cx}
                cy={cy}
                r={isH ? 5.5 : 3.2}
                fill={isH ? 'var(--pm-on-solid)' : accentColor}
                stroke={accentColor}
                strokeWidth={isH ? 2.5 : 0}
              />
              <text
                x={cx}
                y={h - 10}
                textAnchor="middle"
                fill={isH ? 'var(--pm-sidebar-text-active)' : 'var(--pm-muted)'}
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
              >
                {pt.label}
              </text>
              <rect
                x={cx - plotW / Math.max(points.length * 2, 2)}
                y={pad.top}
                width={plotW / Math.max(points.length, 1)}
                height={plotH + 24}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(i)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(Math.max(hoveredPctX, 16), 84)}%`,
            top: `${Math.max(hoveredPctY, 18)}%`,
          }}
        >
          <div className="chart-tooltip-title">{hovered.label}</div>
          <div className="chart-tooltip-row">
            <span style={{ color: accentColor }}>Current</span>
            <strong className="mono">
              {valueFormatter(hovered[valueKey])} {unitLabel}
            </strong>
          </div>
          {showComparison && hovered[prevKey] != null && (
            <div className="chart-tooltip-row">
              <span>Previous</span>
              <span className="mono">
                {valueFormatter(hovered[prevKey])} {unitLabel}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BarChart({ items, height = 240, unit = 'kWh', color = 'var(--pm-info)' }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 680;
  const h = height;
  const pad = { top: 22, right: 16, bottom: 42, left: 56 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  if (!items || !items.length) return null;
  const maxVal = Math.max(...items.map((d) => d.value), 1) * 1.15;
  const step = plotW / items.length;
  const barW = Math.min(step * 0.56, 52);

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="barGradBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--pm-surface-active)" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = maxVal * t;
          const y = pad.top + plotH - t * plotH;
          const label =
            val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : val >= 1000 ? `${(val / 1000).toFixed(0)}k` : Math.round(val);
          return (
            <g key={t}>
              <line x1={pad.left} x2={w - pad.right} y1={y} y2={y} stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)" strokeDasharray="3 4" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--pm-muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                {label}
              </text>
            </g>
          );
        })}

        {items.map((item, i) => {
          const barH = Math.max((item.value / maxVal) * plotH, 4);
          const x = pad.left + i * step + (step - barW) / 2;
          const y = pad.top + plotH - barH;
          const isH = hoverIdx === i;
          return (
            <g
              key={item.label}
              onMouseEnter={() => setHoverIdx(i)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="6"
                fill={item.color || 'url(#barGradBlue)'}
                opacity={hoverIdx !== null && !isH ? 0.55 : 1}
                style={{ transition: 'opacity 150ms ease' }}
              />
              <text
                x={x + barW / 2}
                y={y - 6}
                textAnchor="middle"
                fill={isH ? 'var(--pm-on-solid)' : 'var(--pm-sidebar-text)'}
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {item.topLabel || (item.value >= 1000000 ? `${(item.value / 1000000).toFixed(1)}M` : formatNumber(item.value))}
              </text>
              <text
                x={x + barW / 2}
                y={h - 14}
                textAnchor="middle"
                fill={isH ? 'var(--pm-on-solid)' : 'var(--pm-muted)'}
                fontSize="11"
                fontWeight={isH ? '700' : '500'}
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hoverIdx !== null && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(Math.max(((pad.left + hoverIdx * step + step / 2) / w) * 100, 18), 82)}%`,
            top: '20%',
          }}
        >
          <div className="chart-tooltip-title">{items[hoverIdx].fullLabel || items[hoverIdx].label}</div>
          <div className="chart-tooltip-row">
            <span>Value</span>
            <strong className="mono">
              {formatNumber(items[hoverIdx].value)} {unit}
            </strong>
          </div>
          {items[hoverIdx].meta && (
            <div className="chart-tooltip-row">
              <span>Share</span>
              <span className="mono">{items[hoverIdx].meta}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DualBarChart({ items, height = 240 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 680;
  const h = height;
  const pad = { top: 20, right: 16, bottom: 40, left: 42 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  if (!items || !items.length) return null;
  const maxVal = Math.max(...items.flatMap((d) => [d.solved, d.pending]), 1) * 1.2;
  const step = plotW / items.length;
  const barW = Math.min(step * 0.28, 22);

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0, 0.5, 1].map((t) => {
          const y = pad.top + plotH - t * plotH;
          return (
            <g key={t}>
              <line x1={pad.left} x2={w - pad.right} y1={y} y2={y} stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)" strokeDasharray="3 4" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--pm-muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        {items.map((item, i) => {
          const solvedH = Math.max((item.solved / maxVal) * plotH, 2);
          const pendingH = Math.max((item.pending / maxVal) * plotH, 2);
          const cx = pad.left + i * step + step / 2;
          return (
            <g key={item.label} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: 'pointer' }}>
              <rect x={cx - barW - 2} y={pad.top + plotH - solvedH} width={barW} height={solvedH} rx="4" fill="var(--pm-success)" />
              <rect x={cx + 2} y={pad.top + plotH - pendingH} width={barW} height={pendingH} rx="4" fill="var(--pm-warning)" />
              <text x={cx} y={h - 14} textAnchor="middle" fill={hoverIdx === i ? 'var(--pm-on-solid)' : 'var(--pm-muted)'} fontSize="11">
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hoverIdx !== null && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(Math.max(((pad.left + hoverIdx * step + step / 2) / w) * 100, 18), 82)}%`,
            top: '20%',
          }}
        >
          <div className="chart-tooltip-title">{items[hoverIdx].fullLabel || items[hoverIdx].label}</div>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--pm-success)' }}>Solved</span>
            <strong className="mono">{items[hoverIdx].solved}</strong>
          </div>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--pm-warning)' }}>Pending</span>
            <strong className="mono">{items[hoverIdx].pending}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
