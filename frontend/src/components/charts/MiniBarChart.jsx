/**
 * Lightweight dependency-free bar chart used by unified overview pages.
 * data: [{ label, value, color? }]
 */
export default function MiniBarChart({
  data = [],
  height = 190,
  color = 'var(--pm-info)',
  valueFormatter = (value) => value,
  unit = '',
  showValues = true,
  className = '',
}) {
  if (!data.length) {
    return <div className="pm-empty">No chart data available.</div>;
  }

  const max = Math.max(...data.map((item) => Number(item.value) || 0), 1);

  return (
    <div className={`pm-barchart ${className}`.trim()}>
      <div className="pm-barchart-plot" style={{ height }}>
        {data.map((item, index) => {
          const value = Number(item.value) || 0;
          const pct = Math.max(3, Math.round((value / max) * 100));
          const fill = item.color || color;
          return (
            <div
              key={item.label ?? index}
              className="pm-barchart-col"
              title={`${item.label}: ${valueFormatter(value)}${unit}`}
            >
              <div className="pm-barchart-track">
                {showValues ? (
                  <span className="pm-barchart-value">{valueFormatter(value)}</span>
                ) : null}
                <div
                  className="pm-barchart-bar"
                  style={{
                    height: `${pct}%`,
                    background: `linear-gradient(180deg, ${fill}, color-mix(in srgb, ${fill} 48%, var(--pm-bg)))`,
                    boxShadow: `0 0 18px color-mix(in srgb, ${fill} 30%, transparent)`,
                  }}
                />
              </div>
              <span className="pm-barchart-label">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
