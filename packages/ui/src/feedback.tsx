import * as React from 'react';
import { cn } from './utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[6px] bg-[#E2E8F0]/70', className)} />;
}

export interface StateBlockProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  tone?: 'default' | 'error';
}

export function EmptyState({ title, description, action }: StateBlockProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[#CBD5E1] bg-white px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#64748B]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, description, action }: StateBlockProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-6 py-8 text-center"
    >
      <h3 className="text-sm font-semibold text-[#991B1B]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#B91C1C]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-6 py-10 text-sm text-[#64748B]">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-[#CBD5E1] border-t-[#2563EB]"
      />
      <span>{label}</span>
    </div>
  );
}

export interface PageHeaderProps {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbs?: Array<{ label: string; href?: string }>;
}

export function PageHeader({ title, eyebrow, description, actions, breadcrumbs }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-2 pb-4">
      {eyebrow ? (
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
          {eyebrow}
        </p>
      ) : breadcrumbs && breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#64748B]">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.label}>
              {idx > 0 ? <span aria-hidden="true">/</span> : null}
              {crumb.href ? (
                <a href={crumb.href} className="hover:text-[#0F172A]">
                  {crumb.label}
                </a>
              ) : (
                <span className="text-[#475569]">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-[#0F172A]">
            {title}
          </h1>
          {description ? <p className="mt-1 text-sm text-[#475569]">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export interface SimplePaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize = 25,
  itemLabel = 'items',
  onPageChange,
}: SimplePaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = totalItems && totalItems > 0 ? (page - 1) * pageSize + 1 : 0;
  const end = totalItems ? Math.min(totalItems, page * pageSize) : 0;

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(safeTotalPages, page + 2);
  for (let p = startPage; p <= endPage; p += 1) {
    pageNumbers.push(p);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#64748B]">
      <span>
        {totalItems !== undefined ? (
          totalItems === 0 ? (
            `0 ${itemLabel}`
          ) : (
            <>
              <strong className="font-medium text-[#0F172A]">
                {start}–{end}
              </strong>{' '}
              of <strong className="font-medium text-[#0F172A]">{totalItems}</strong> {itemLabel}
            </>
          )
        ) : (
          <>
            Page <strong className="text-[#0F172A]">{page}</strong> of{' '}
            <strong className="text-[#0F172A]">{safeTotalPages}</strong>
          </>
        )}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ‹
        </button>
        {pageNumbers.map((num) => (
          <button
            key={num}
            type="button"
            aria-current={num === page ? 'page' : undefined}
            onClick={() => onPageChange(num)}
            className={cn(
              'inline-flex h-8 min-w-8 items-center justify-center rounded-[6px] border px-2 text-xs font-medium transition-colors',
              num === page
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]',
            )}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ›
        </button>
      </div>
    </div>
  );
}

