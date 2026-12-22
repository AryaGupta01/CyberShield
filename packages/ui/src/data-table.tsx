import * as React from 'react';
import { cn } from './utils';
import { EmptyState, ErrorState, Skeleton } from './feedback';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  density?: 'compact' | 'default';
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Semantic, accessible enterprise data table matching Figma 2:6009 metrics
 * with proper horizontal cell padding (fixes Figma Incident ID / Title 0px gap).
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  onRowClick,
  emptyTitle = 'No records found',
  emptyDescription = 'Adjust your filters or create a new record to get started.',
  emptyAction,
  density = 'default',
  footer,
  className,
}: DataTableProps<T>) {
  const rowHeightClass = density === 'compact' ? 'h-9' : 'h-[42px]';

  if (error) {
    return (
      <ErrorState
        title="Unable to load table data"
        description={error}
        action={
          onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-8 items-center rounded-[6px] border border-[#FECACA] bg-white px-3 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
            >
              Retry
            </button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white',
        className,
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="h-9 border-b border-[#E2E8F0] bg-[#F1F5F9]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-wide text-[#475569]',
                    col.headerClassName,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {loading ? (
              Array.from({ length: 5 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className={rowHeightClass}>
                  {columns.map((col) => (
                    <td key={`${col.key}-${rowIdx}`} className="px-3">
                      <Skeleton className="h-4 w-4/5" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-6">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    rowHeightClass,
                    'bg-white transition-colors',
                    onRowClick ? 'cursor-pointer hover:bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]/60',
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'whitespace-nowrap px-3 py-2 text-[13px] text-[#0F172A]',
                        col.className,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
