import { useState, useMemo } from 'react';
import { estimateIntervalCost, formatCurrency, formatNumber } from '../../utils/consumerBilling.js';

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export default function ConsumptionChart({ data, chartType = 'line', language = 'en', t }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const width = 820;
  const height = 310;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { maxVal, yTicks, points, average } = useMemo(() => {
    const values = data.map((d) => d.units);
    const rawMax = Math.max(...values, 10);
    const step = rawMax <= 20 ? 5 : rawMax <= 100 ? 20 : 100;
    const computedMax = Math.ceil((rawMax * 1.16) / step) * step;
    const avg = values.reduce((acc, v) => acc + v, 0) / Math.max(values.length, 1);

    const ticks = [];
    const tickCount = 4;
    for (let i = 0; i <= tickCount; i++) {
      ticks.push((computedMax / tickCount) * i);
    }

    const pts = data.map((d, idx) => {
      const x =
        data.length === 1
          ? padLeft + innerW / 2
          : chartType === 'bar'
            ? padLeft + (innerW / data.length) * (idx + 0.5)
            : padLeft + (innerW / (data.length - 1)) * idx;
      const y = padTop + innerH - (d.units / computedMax) * innerH;
      return { ...d, x, y };
    });

    return { maxVal: computedMax, yTicks: ticks, points: pts, average: avg };
  }, [data, chartType, innerW, innerH]);

  const smoothLinePath = useMemo(() => buildSmoothPath(points), [points]);
  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const baseY = padTop + innerH;
    return `${smoothLinePath} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`;
  }, [smoothLinePath, points, innerH]);

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null;
  const barWidth = Math.min(48, Math.max(18, (innerW / Math.max(data.length, 1)) * 0.56));
  const avgY = padTop + innerH - (average / maxVal) * innerH;

  return (
    <div
      className="chart-wrapper"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={t.consumption.chartAxisY}
      >
        <defs>
          <linearGradient id="pmAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pm-surface-active)" stopOpacity="0.38" />
            <stop offset="75%" stopColor="var(--pm-surface-active)" stopOpacity="0.06" />
            <stop offset="100%" stopColor="var(--pm-surface-active)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pmBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pm-accent-strong)" />
            <stop offset="100%" stopColor="var(--pm-surface-active)" />
          </linearGradient>
          <filter id="pmGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Horizontal Y Grid Lines & Labels */}
        {yTicks.map((tick) => {
          const y = padTop + innerH - (tick / maxVal) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="color-mix(in srgb, var(--pm-accent-strong) 12%, transparent)"
                strokeDasharray={tick === 0 ? undefined : '4 5'}
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                fill="var(--pm-muted)"
                fontSize="11.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        {/* Average Reference Line */}
        <line
          x1={padLeft}
          y1={avgY}
          x2={width - padRight}
          y2={avgY}
          stroke="color-mix(in srgb, var(--pm-warning) 42%, transparent)"
          strokeDasharray="6 6"
          strokeWidth="1.2"
        />

        {/* Line Graph Mode */}
        {chartType === 'line' && (
          <>
            <path d={areaPath} fill="url(#pmAreaGrad)" />
            <path
              d={smoothLinePath}
              fill="none"
              stroke="var(--pm-info)"
              strokeWidth="3"
              strokeLinecap="round"
              filter="url(#pmGlow)"
              style={{
                strokeDasharray: 1800,
                strokeDashoffset: 0,
                animation: 'lineReveal 650ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />

            {/* Hover Guide */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + innerH}
                stroke="color-mix(in srgb, var(--pm-accent-strong) 38%, transparent)"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
            )}

            {/* Data Points */}
            {points.map((pt, idx) => {
              const isActive = hoveredIndex === idx;
              return (
                <g key={`${pt.label}-${idx}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 11 : 8}
                    fill="color-mix(in srgb, var(--pm-surface-active) 22%, transparent)"
                    style={{ transition: 'r 140ms ease' }}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 5.5 : 4.2}
                    fill={isActive ? 'var(--pm-on-solid)' : 'var(--pm-accent-strong)'}
                    stroke="var(--pm-bg-soft)"
                    strokeWidth="2"
                  />
                  <rect
                    x={pt.x - 24}
                    y={padTop}
                    width={48}
                    height={innerH + 12}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.label}: ${pt.units} kWh`}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onFocus={() => setHoveredIndex(idx)}
                    onBlur={() => setHoveredIndex(null)}
                  />
                </g>
              );
            })}
          </>
        )}

        {/* Bar Graph Mode */}
        {chartType === 'bar' &&
          points.map((pt, idx) => {
            const barH = Math.max(4, padTop + innerH - pt.y);
            const isActive = hoveredIndex === idx;
            return (
              <g key={`${pt.label}-${idx}`}>
                <rect
                  x={pt.x - barWidth / 2}
                  y={pt.y}
                  width={barWidth}
                  height={barH}
                  rx="7"
                  fill={isActive ? 'var(--pm-accent-strong)' : 'url(#pmBarGrad)'}
                  opacity={hoveredIndex === null || isActive ? 1 : 0.62}
                  style={{
                    transformOrigin: `${pt.x}px ${padTop + innerH}px`,
                    animation: 'barRise 400ms cubic-bezier(0.16, 1, 0.3, 1)',
                    transition: 'opacity 140ms ease, fill 140ms ease',
                    cursor: 'pointer',
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.label}: ${pt.units} kWh`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onFocus={() => setHoveredIndex(idx)}
                  onBlur={() => setHoveredIndex(null)}
                />
                {isActive && (
                  <text
                    x={pt.x}
                    y={pt.y - 8}
                    textAnchor="middle"
                    fill="var(--pm-sidebar-text-active)"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {formatNumber(pt.units, pt.units % 1 === 0 ? 0 : 1)}
                  </text>
                )}
              </g>
            );
          })}

        {/* X Axis Labels */}
        {points.map((pt, idx) => (
          <text
            key={`xlabel-${pt.label}-${idx}`}
            x={pt.x}
            y={height - 14}
            textAnchor="middle"
            fill={hoveredIndex === idx ? 'var(--pm-accent-strong)' : 'var(--pm-muted)'}
            fontSize="11.5"
            fontWeight={hoveredIndex === idx ? '600' : '400'}
            fontFamily="DM Sans, sans-serif"
          >
            {pt.label}
          </text>
        ))}

        {/* Y Axis Unit Legend */}
        <text
          x={padLeft}
          y={13}
          fill="var(--pm-muted)"
          fontSize="11"
          fontFamily="DM Sans, sans-serif"
        >
          {t.consumption.chartAxisY}
        </text>
      </svg>

      {activePoint && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(88, Math.max(12, (activePoint.x / width) * 100))}%`,
            top: `${Math.max(18, (activePoint.y / height) * 100)}%`,
          }}
        >
          <div className="chart-tooltip-label">{activePoint.label}</div>
          <div className="chart-tooltip-value">
            {formatNumber(activePoint.units, activePoint.units % 1 === 0 ? 0 : 1)} kWh
          </div>
          <div className="chart-tooltip-sub">
            {t.consumption.estCostCol}: {formatCurrency(estimateIntervalCost(activePoint.units), language)}
          </div>
        </div>
      )}
    </div>
  );
}
