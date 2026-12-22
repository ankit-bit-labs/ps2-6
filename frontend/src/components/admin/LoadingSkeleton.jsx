export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="glass-card" aria-label="Loading view">
      <div className="skeleton-line" style={{ width: '32%', height: 20, marginBottom: 16 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="skeleton-line" style={{ width: `${92 - i * 8}%`, height: 14 }} />
        ))}
      </div>
    </div>
  );
}
