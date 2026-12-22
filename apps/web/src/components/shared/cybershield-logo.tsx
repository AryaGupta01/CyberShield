import * as React from 'react';
import { cn } from '@cybershield/ui';

export interface CyberShieldLogoProps {
  variant?: 'mark' | 'lockup' | 'stacked';
  size?: number;
  className?: string;
  subtitle?: string;
}

/**
 * Official CyberShield vector SVG brand mark (converted from approved brand artwork).
 * Uses clean vector paths with transparent background and crisp scaling at any DPI.
 */
export function CyberShieldMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      role="img"
      aria-label="CyberShield"
      className={cn('shrink-0', className)}
    >
      <path
        d="M64 12L104 28V59C104 84.5 87.2 104.8 64 116C40.8 104.8 24 84.5 24 59V28L64 12Z"
        fill="var(--cs-brand-green, #007A2F)"
      />
      <path
        d="M64 21L95 33.5V58.5C95 79.2 81.8 95.8 64 105.6C46.2 95.8 33 79.2 33 58.5V33.5L64 21Z"
        fill="#FFFFFF"
      />
      <path
        d="M64 26.5L89.5 36.8V58C89.5 75.8 78.6 90.2 64 99C49.4 90.2 38.5 75.8 38.5 58V36.8L64 26.5Z"
        fill="var(--cs-brand-green, #007A2F)"
      />
      <path
        d="M54 57V49.5C54 43.98 58.48 39.5 64 39.5C69.52 39.5 74 43.98 74 49.5V57"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <rect x="48" y="55" width="32" height="24" rx="5" fill="#FFFFFF" />
      <circle cx="64" cy="64.5" r="3.4" fill="var(--cs-brand-green, #007A2F)" />
      <path d="M62 66.5H66L66.8 73.5H61.2L62 66.5Z" fill="var(--cs-brand-green, #007A2F)" />
      <path
        d="M107 44C116 49 112 63 91 77C68 92 37 101 20 96C9 93 8 83 18 73"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M107 44C116 49 112 63 91 77C68 92 37 101 20 96C9 93 8 83 18 73"
        fill="none"
        stroke="var(--cs-brand-green, #007A2F)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CyberShieldLogo({
  variant = 'lockup',
  size = 34,
  className,
  subtitle = 'SECURITY INTELLIGENCE',
}: CyberShieldLogoProps) {
  if (variant === 'mark') {
    return <CyberShieldMark size={size} className={className} />;
  }

  if (variant === 'stacked') {
    return (
      <div className={cn('inline-flex flex-col items-center gap-1.5', className)}>
        <CyberShieldMark size={size} />
        <span className="text-xl font-bold tracking-tight">
          <span className="text-[#005A22]">Cyber</span>
          <span className="text-[#007A2F]">Shield</span>
        </span>
      </div>
    );
  }

  return (
    <div className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      <CyberShieldMark size={size} />
      <div className="min-w-0">
        <div className="truncate text-[14px] font-bold leading-tight tracking-tight">
          <span className="text-[#005A22]">Cyber</span>
          <span className="text-[#007A2F]">Shield</span>
        </div>
        {subtitle ? (
          <div className="truncate text-[9px] font-medium tracking-wider text-[#64748B]">
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
}
