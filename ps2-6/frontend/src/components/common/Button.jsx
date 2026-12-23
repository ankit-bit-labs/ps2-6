import { Loader2 } from 'lucide-react';

/**
 * Shared button used across the unified shell and management pages.
 * variant: primary | secondary | ghost | outline | danger | subtle
 * size: sm | md | lg
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  ...rest
}) {
  const iconSize = size === 'sm' ? 15 : 17;
  const classes = [
    'pm-btn',
    `pm-btn--${variant}`,
    `pm-btn--${size}`,
    fullWidth ? 'pm-btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 size={iconSize} className="pm-spin" aria-hidden="true" /> : null}
      {!loading && Icon ? <Icon size={iconSize} aria-hidden="true" /> : null}
      {children != null && children !== false ? <span>{children}</span> : null}
      {!loading && IconRight ? <IconRight size={iconSize} aria-hidden="true" /> : null}
    </button>
  );
}
