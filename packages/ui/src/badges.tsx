import * as React from 'react';
import { cn } from './utils';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'muted';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]',
  success: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
  warning: 'bg-[#FFFBEB] text-[#A16207] border-[#FDE68A]',
  error: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  muted: 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]',
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[4px] border px-2 py-0.5 text-xs font-medium',
        badgeStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

const severityMap: Record<Severity, { label: string; className: string }> = {
  CRITICAL: { label: 'Critical', className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]' },
  HIGH: { label: 'High', className: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]' },
  MEDIUM: { label: 'Medium', className: 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]' },
  LOW: { label: 'Low', className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  INFO: { label: 'Info', className: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]' },
};

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const cfg = severityMap[severity];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs font-medium',
        cfg.className,
        className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toUpperCase();
  const variant: BadgeVariant =
    normalized === 'ACTIVE' ||
    normalized === 'OK' ||
    normalized === 'SUCCESS' ||
    normalized === 'RESOLVED' ||
    normalized === 'CONTAINED' ||
    normalized === 'RECOVERED'
      ? 'success'
      : normalized === 'PENDING' ||
          normalized === 'PENDING_VERIFICATION' ||
          normalized === 'WARNING' ||
          normalized === 'TRIAGE'
        ? 'warning'
        : normalized === 'SUSPENDED' ||
            normalized === 'FAILED' ||
            normalized === 'DENIED' ||
            normalized === 'ERROR'
          ? 'error'
          : normalized === 'OPEN' || normalized === 'INVESTIGATING' || normalized === 'ACKNOWLEDGED'
            ? 'info'
            : 'muted';
  return (
    <Badge variant={variant} className={className}>
      {status.replace(/_/g, ' ')}
    </Badge>
  );
}

export function LiveIndicator({ label = 'Live', className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]',
        className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
      {label}
    </span>
  );
}

