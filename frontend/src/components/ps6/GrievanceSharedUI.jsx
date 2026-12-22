import React, { useEffect } from "react";
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";

export function StatusText({ label, tone = "muted" }) {
  return (
    <span className={`indicator-text ${tone}`}>
      <span className="indicator-bar" aria-hidden="true" />
      {label}
    </span>
  );
}

export function Modal({ title, subtitle, wide = false, narrow = false, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className={`modal-box ${wide ? "wide" : ""} ${narrow ? "narrow" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{title}</h3>
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="modal-close" aria-label="Close modal" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div>{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ToastList({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.type === "success"
            ? CheckCircle2
            : t.type === "error"
            ? AlertCircle
            : t.type === "warning"
            ? AlertTriangle
            : Info;
        return (
          <div key={t.id} className={`toast ${t.type || "info"}`}>
            <Icon
              size={17}
              style={{
                flexShrink: 0,
                color:
                  t.type === "success"
                    ? "var(--pm-success)"
                    : t.type === "error"
                    ? "var(--pm-danger)"
                    : t.type === "warning"
                    ? "var(--pm-warning)"
                    : "var(--pm-info)",
              }}
            />
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              style={{ background: "transparent", border: "none", color: "var(--pm-border)", padding: 2 }}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// Reusable SVG Grouped Bar Chart with hover tooltip title
export function GroupedBarChart({ data, series, height = 250, onBarClick }) {
  if (!data || !data.length) {
    return <div className="empty-state">No chart data available.</div>;
  }

  const width = 680;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...data.flatMap((d) => series.map((s) => Number(d[s.key] || 0)))
  );
  const niceMax = Math.ceil(maxVal / 2) * 2;
  const ticks = 4;

  const groupW = innerW / data.length;
  const barGap = 4;
  const maxBarArea = groupW * 0.68;
  const barW = Math.max(8, (maxBarArea - barGap * (series.length - 1)) / series.length);

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Comparison bar chart"
      >
        {Array.from({ length: ticks + 1 }).map((_, idx) => {
          const val = Math.round((niceMax / ticks) * idx);
          const y = padTop + innerH - (val / niceMax) * innerH;
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="color-mix(in srgb, var(--pm-border) 16%, transparent)"
                strokeDasharray={idx === 0 ? "0" : "3 4"}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--pm-border)"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
              >
                {val}
              </text>
            </g>
          );
        })}

        {data.map((item, gi) => {
          const groupStart =
            padLeft + gi * groupW + (groupW - (barW * series.length + barGap * (series.length - 1))) / 2;
          const centerX = padLeft + gi * groupW + groupW / 2;
          return (
            <g
              key={item.id || item.label}
              style={{ cursor: onBarClick ? "pointer" : "default" }}
              onClick={() => onBarClick && onBarClick(item)}
            >
              {series.map((s, si) => {
                const value = Number(item[s.key] || 0);
                const bh = (value / niceMax) * innerH;
                const x = groupStart + si * (barW + barGap);
                const y = padTop + innerH - bh;
                return (
                  <g key={s.key}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(0, bh)}
                      rx={3}
                      fill={s.color}
                      opacity={0.9}
                    >
                      <title>{`${item.label} — ${s.label}: ${value}`}</title>
                    </rect>
                    {value > 0 && series.length <= 3 && (
                      <text
                        x={x + barW / 2}
                        y={Math.max(12, y - 4)}
                        textAnchor="middle"
                        fill="var(--pm-text)"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {value}
                      </text>
                    )}
                  </g>
                );
              })}
              <text
                x={centerX}
                y={height - 16}
                textAnchor="middle"
                fill="var(--pm-text-soft)"
                fontSize="11"
                fontWeight="500"
              >
                {item.shortLabel || item.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        {series.map((s) => (
          <div className="chart-legend-item" key={s.key}>
            <span className="chart-swatch" style={{ background: s.color }} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Reusable SVG Donut Chart for priority breakdown
export function DonutChart({ segments, centerValue, centerLabel }) {
  const size = 180;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  let offset = 0;

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={centerLabel}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="color-mix(in srgb, var(--pm-border) 14%, transparent)"
          strokeWidth={stroke}
        />
        {segments.map((seg) => {
          const frac = seg.value / total;
          const dash = frac * circumference;
          const currentOffset = offset;
          offset += dash;
          if (seg.value <= 0) return null;
          return (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-currentOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              strokeLinecap="butt"
            >
              <title>{`${seg.label}: ${seg.value}`}</title>
            </circle>
          );
        })}
        <text
          x={size / 2}
          y={size / 2 - 4}
          textAnchor="middle"
          fill="var(--pm-on-solid)"
          fontSize="26"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {centerValue}
        </text>
        <text
          x={size / 2}
          y={size / 2 + 16}
          textAnchor="middle"
          fill="var(--pm-border)"
          fontSize="11.5"
        >
          {centerLabel}
        </text>
      </svg>
    </div>
  );
}
