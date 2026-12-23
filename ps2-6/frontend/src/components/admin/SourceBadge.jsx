// Visible badge showing prediction/data provenance: model | rule | mock
export function SourceBadge({ source = 'mock', compact = false }) {
  const meta =
    source === 'model'
      ? {
          label: compact ? 'model estimate' : 'Model estimate · human decides',
          color: 'var(--pm-info)',
          bg: 'color-mix(in srgb, var(--pm-info) 14%, transparent)',
          border: 'color-mix(in srgb, var(--pm-info) 34%, transparent)',
        }
      : source === 'rule'
      ? {
          label: 'rule',
          color: 'var(--pm-warning)',
          bg: 'color-mix(in srgb, var(--pm-warning) 14%, transparent)',
          border: 'color-mix(in srgb, var(--pm-warning) 34%, transparent)',
        }
      : {
          label: 'Sample data',
          color: 'var(--pm-text-soft)',
          bg: 'color-mix(in srgb, var(--pm-violet) 14%, transparent)',
          border: 'color-mix(in srgb, var(--pm-violet) 34%, transparent)',
        };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 7px',
        borderRadius: 6,
        fontSize: 10.5,
        fontWeight: 600,
        fontFamily: 'var(--font-mono)',
        color: meta.color,
        background: meta.bg,
        border: `1px solid ${meta.border}`,
        whiteSpace: 'nowrap',
        letterSpacing: '0.02em',
      }}
      title={
        source === 'model'
          ? 'Estimated by ML model — a human officer makes the final decision.'
          : source === 'rule'
          ? 'Computed deterministically by a business/safety/SLA rule.'
          : 'Sample fallback data generated from docs/frontend_api_contract.md.'
      }
    >
      {meta.label}
    </span>
  );
}
