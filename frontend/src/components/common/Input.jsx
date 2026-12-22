import { AlertCircle } from 'lucide-react';

/**
 * Shared form control. Renders an <input>, <select> or <textarea> depending on
 * the `as` prop, with optional label, leading icon, hint and error message.
 */
export default function Input({
  label,
  id,
  error = '',
  hint = '',
  icon: Icon,
  as = 'input',
  className = '',
  children,
  required = false,
  ...rest
}) {
  const Tag = as;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={`pm-field ${className}`.trim()}>
      {label ? (
        <label className="pm-field-label" htmlFor={id}>
          {label}
          {required ? <span className="pm-field-required" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      <div
        className={`pm-input-wrap${error ? ' has-error' : ''}${Icon ? ' has-icon' : ''}${
          as === 'textarea' ? ' is-textarea' : ''
        }`}
      >
        {Icon ? <Icon size={16} className="pm-input-icon" aria-hidden="true" /> : null}
        <Tag
          id={id}
          className={`pm-input${as === 'textarea' ? ' pm-textarea' : ''}${
            as === 'select' ? ' pm-select' : ''
          }`}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...rest}
        >
          {children}
        </Tag>
      </div>
      {error ? (
        <p className="pm-field-error" id={`${id}-error`} role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="pm-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
