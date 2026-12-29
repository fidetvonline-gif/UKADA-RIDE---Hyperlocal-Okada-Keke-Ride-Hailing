import React from 'react';

export interface UkadaLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'icon' | 'badge';
  subtitle?: string;
  className?: string;
  onClick?: () => void;
  theme?: 'dark' | 'light';
}

export const UkadaMarkIcon: React.FC<{ size?: number | string; className?: string; idSuffix?: string }> = ({
  size = 36,
  className = '',
}) => (
  <svg width={size} height={size} viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`} role="img" aria-label="UKADA">
    <rect x="2" y="2" width="40" height="40" rx="6" fill="var(--brand-primary)" />
    <path d="M13 10v13a9 9 0 0 0 18 0V10" stroke="var(--brand-text)" strokeWidth="4" strokeLinecap="round" />
    <circle cx="22" cy="34" r="2.5" fill="var(--brand-text)" />
  </svg>
);

export const UkadaLogo: React.FC<UkadaLogoProps> = ({ size = 'md', variant = 'full', subtitle, className = '', onClick }) => {
  const dimensions = {
    sm: { icon: 28, text: 'text-sm' },
    md: { icon: 36, text: 'text-base' },
    lg: { icon: 44, text: 'text-xl' },
    xl: { icon: 54, text: 'text-2xl' },
  }[size];
  const content = (
    <>
      <UkadaMarkIcon size={dimensions.icon} />
      {variant !== 'icon' && (
        <span className="flex flex-col leading-tight">
          <span className={`font-bold tracking-tight text-ink ${dimensions.text}`}>UKADA <span className="text-brand">RIDE</span></span>
          {subtitle && <span className="text-sm text-secondary">{subtitle}</span>}
        </span>
      )}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label="UKADA Ride home" className={`inline-flex items-center gap-2 text-left ${className}`}>
        {content}
      </button>
    );
  }
  return <span className={`inline-flex items-center gap-2 ${className}`}>{content}</span>;
};
