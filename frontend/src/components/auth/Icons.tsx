import React from 'react';

interface IconProps {
  className?: string;
}

export const MiniKonarkWheelIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="miniWheelGold" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--pm-text)" />
        <stop offset="50%" stopColor="var(--pm-accent-2)" />
        <stop offset="100%" stopColor="var(--pm-warning)" />
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="15.2" stroke="url(#miniWheelGold)" strokeWidth="1.9" />
    <circle cx="18" cy="18" r="12.6" stroke="url(#miniWheelGold)" strokeWidth="0.9" strokeOpacity="0.85" />
    <circle cx="18" cy="18" r="4.6" fill="url(#miniWheelGold)" fillOpacity="0.22" stroke="url(#miniWheelGold)" strokeWidth="1.2" />
    <circle cx="18" cy="18" r="1.9" fill="var(--pm-accent-2)" />
    {Array.from({ length: 8 }).map((_, idx) => {
      const angle = idx * 45;
      return (
        <g key={idx} transform={`rotate(${angle} 18 18)`}>
          <line x1="18" y1="13.4" x2="18" y2="5.2" stroke="url(#miniWheelGold)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="18" cy="9.2" r="1.15" fill="var(--pm-accent-2)" />
        </g>
      );
    })}
    {Array.from({ length: 8 }).map((_, idx) => {
      const angle = idx * 45 + 22.5;
      return (
        <line
          key={`m-${idx}`}
          x1="18"
          y1="13.4"
          x2="18"
          y2="5.4"
          stroke="url(#miniWheelGold)"
          strokeWidth="0.75"
          strokeOpacity="0.8"
          transform={`rotate(${angle} 18 18)`}
        />
      );
    })}
  </svg>
);

export const MailIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="2.5" y="4.8" width="19" height="14.4" rx="2.4" fill="currentColor" />
    <path
      d="M4.2 6.8L12 12.6L19.8 6.8"
      stroke="var(--pm-input-bg)"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M7.5 10.2V7.8C7.5 5.31 9.51 3.3 12 3.3C14.49 3.3 16.5 5.31 16.5 7.8V10.2"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <rect x="4.5" y="9.8" width="15" height="11" rx="2.6" fill="currentColor" />
    <circle cx="12" cy="14.7" r="1.4" fill="var(--pm-input-bg)" />
    <path d="M12 15.6V17.9" stroke="var(--pm-input-bg)" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const UserIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="12" cy="8.2" r="4" fill="currentColor" />
    <path d="M4.5 19.6C4.5 15.9 7.85 13.4 12 13.4C16.15 13.4 19.5 15.9 19.5 19.6C19.5 20.15 19.05 20.6 18.5 20.6H5.5C4.95 20.6 4.5 20.15 4.5 19.6Z" fill="currentColor" />
  </svg>
);

export const EyeOpenIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M2.2 12C3.9 8.2 7.6 5.6 12 5.6C16.4 5.6 20.1 8.2 21.8 12C20.1 15.8 16.4 18.4 12 18.4C7.6 18.4 3.9 15.8 2.2 12Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

export const EyeOffIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M10.4 5.8C10.92 5.67 11.45 5.6 12 5.6C16.4 5.6 20.1 8.2 21.8 12C21.1 13.55 20.05 14.92 18.72 16.02M6.4 7.35C4.55 8.58 3.1 10.18 2.2 12C3.9 15.8 7.6 18.4 12 18.4C13.68 18.4 15.27 18.02 16.68 17.34"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.88 9.88C9.34 10.42 9 11.17 9 12C9 13.66 10.34 15 12 15C12.83 15 13.58 14.66 14.12 14.12"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path d="M3.5 3.5L20.5 20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M3.2 8.2L6.4 11.4L12.8 4.8"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const AlertCircleIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10 6.2V10.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx="10" cy="13.8" r="1" fill="currentColor" />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
    <path d="M6.5 10.2L8.9 12.6L13.7 7.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M12.5 4.8L7.3 10L12.5 15.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
