import { useState, useMemo } from 'react';
import { formatNumber } from '../../utils/consumerBilling.js';

export default function SmartMeterChart({ series, avgKw }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 860;
  const height = 276;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { maxKw, yTicks, barW } = useMemo(() => {
    const rawMax = Math.max(...series.map((s) => s.demandKw), 1.5);
    const rounded = Math.ceil(rawMax * 1.18 * 2) / 2;
    const ticks = [0, rounded * 0.25, rounded * 0.5, rounded * 0.75, rounded];
    return {
      maxKw: rounded,
      yTicks: ticks,
      barW: Math.max(3.5, (innerW / Math.max(series.length, 1)) * 0.72),
    };
  }, [series, innerW]);

  const active = hoveredIdx !== null ? series[hoveredIdx] : null;
  const avgY = padTop + innerH - (avgKw / maxKw) * innerH;
  const xLabels = [0, 12, 24, 36, 48, 60, 72, 84, 95];

  return (
    <div className="chart-wrapper" onMouseLeave={() => setHoveredIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="15-minute smart meter load profile in kilowatts"
      >
        <defs>
          <linearGradient id="smNormalBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pm-accent-strong)" />
            <stop offset="100%" stopColor="var(--pm-faint)" />
          </linearGradient>
          <linearGradient id="smPeakBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pm-warning)" />
            <stop offset="100%" stopColor="var(--pm-warning)" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = padTop + innerH - (tick / maxKw) * innerH;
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
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--pm-muted)"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Average kW reference line */}
        <line
          x1={padLeft}
          y1={avgY}
          x2={width - padRight}
          y2={avgY}
          stroke="color-mix(in srgb, var(--pm-accent-strong) 52%, transparent)"
          strokeDasharray="6 5"
          strokeWidth="1.2"
        />

        {/* 96 x 15-min interval bars */}
        {series.map((slot, idx) => {
          const x = padLeft + (innerW / series.length) * idx + ((innerW / series.length) - barW) / 2;
          const h = Math.max(3, (slot.demandKw / maxKw) * innerH);
          const y = padTop + innerH - h;
          const isHovered = hoveredIdx === idx;
          return (
            <g key={slot.label}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="2"
                fill={slot.isPeak ? 'url(#smPeakBar)' : 'url(#smNormalBar)'}
                opacity={hoveredIdx === null || isHovered ? 0.96 : 0.45}
                style={{ cursor: 'pointer', transition: 'opacity 100ms ease' }}
                onMouseEnter={() => setHoveredIdx(idx)}
              />
            </g>
          );
        })}

        {/* X Axis tick labels every 3 hours */}
        {xLabels.map((idx) => {
          const slot = series[idx];
          if (!slot) return null;
          const x = padLeft + (innerW / series.length) * (idx + 0.5);
          return (
            <text
              key={slot.label}
              x={x}
              y={height - 14}
              textAnchor="middle"
              fill="var(--pm-muted)"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              {slot.label}
            </text>
          );
        })}

        <text x={padLeft} y={13} fill="var(--pm-muted)" fontSize="11" fontFamily="DM Sans, sans-serif">
          Demand (kW) · 96 intervals (15 min) · Amber = Peak window
        </text>
      </svg>

      {active && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(88, Math.max(12, ((padLeft + (innerW / series.length) * (hoveredIdx + 0.5)) / width) * 100))}%`,
            top: `${Math.max(18, ((padTop + innerH - (active.demandKw / maxKw) * innerH) / height) * 100)}%`,
          }}
        >
          <div className="chart-tooltip-label">
            {active.label} (15-min) {active.isPeak ? '· Peak' : ''}
          </div>
          <div className="chart-tooltip-value" style={{ color: active.isPeak ? 'var(--pm-warning)' : 'var(--pm-accent-strong)' }}>
            {formatNumber(active.demandKw, 2)} kW
          </div>
          <div className="chart-tooltip-sub">
            Energy: {formatNumber(active.units, 3)} kWh
          </div>
        </div>
      )}
    </div>
  );
}
