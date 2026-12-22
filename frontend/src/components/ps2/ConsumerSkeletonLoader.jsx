export default function SkeletonLoader() {
  return (
    <div aria-busy="true" aria-label="Loading section">
      <div className="skeleton-block" style={{ height: '126px', width: '100%', borderRadius: '18px' }} />
      <div className="skeleton-grid">
        <div className="skeleton-block" style={{ height: '112px' }} />
        <div className="skeleton-block" style={{ height: '112px' }} />
        <div className="skeleton-block" style={{ height: '112px' }} />
        <div className="skeleton-block" style={{ height: '112px' }} />
      </div>
      <div className="skeleton-block" style={{ height: '240px', width: '100%', marginTop: '22px', borderRadius: '16px' }} />
    </div>
  );
}
