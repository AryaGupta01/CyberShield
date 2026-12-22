'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  DataTable,
  EmptyState,
  FilterDropdown,
  PageHeader,
  Pagination,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface AuditRow {
  id: string;
  eventId: string;
  action: string;
  actorId: string | null;
  actorType: string;
  resourceType: string;
  resourceId: string | null;
  outcome: string;
  requestId: string;
  occurredAt: string;
}

export default function AuditLogsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const [page, setPage] = React.useState(1);
  const [outcome, setOutcome] = React.useState('');

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), limit: '15' });
    if (outcome) p.set('outcome', outcome);
    return p.toString();
  }, [page, outcome]);

  const auditQuery = useQuery({
    queryKey: ['audit', activeOrganization?.id, qs],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.getWithMeta<AuditRow[]>(`/audit?${qs}`),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view tenant-isolated audit logs."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: 'occurredAt',
      header: 'Timestamp (UTC)',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => new Date(r.occurredAt).toISOString().replace('T', ' ').slice(0, 19),
    },
    {
      key: 'action',
      header: 'Action',
      className: 'font-mono text-xs font-medium text-[#0F172A]',
      render: (r) => r.action,
    },
    {
      key: 'resource',
      header: 'Resource',
      className: 'text-xs text-[#475569]',
      render: (r) => r.resourceType,
    },
    {
      key: 'actorType',
      header: 'Actor',
      className: 'text-xs text-[#475569]',
      render: (r) => r.actorType,
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) => <StatusBadge status={r.outcome} />,
    },
    {
      key: 'requestId',
      header: 'Request ID',
      className: 'font-mono text-[11px] text-[#64748B]',
      render: (r) => r.requestId.slice(0, 12),
    },
  ];

  const pagination = auditQuery.data?.meta.pagination;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="GOVERNANCE / AUDIT TRAIL"
        title="Audit Logs"
        description="Append-oriented record of authentication, membership, organization, and response actions."
      />
      <div className="flex items-center gap-2">
        <FilterDropdown
          label="Outcome"
          value={outcome}
          options={[
            { value: 'SUCCESS', label: 'Success' },
            { value: 'FAILURE', label: 'Failure' },
            { value: 'DENIED', label: 'Denied' },
          ]}
          onChange={(val) => {
            setOutcome(val);
            setPage(1);
          }}
        />
      </div>
      <DataTable
        columns={columns}
        data={auditQuery.data?.data ?? []}
        rowKey={(r) => r.id}
        loading={auditQuery.isLoading}
        error={auditQuery.error instanceof Error ? auditQuery.error.message : null}
        onRetry={() => void auditQuery.refetch()}
        emptyTitle="No audit events yet"
        emptyDescription="Actions in this workspace will automatically appear here."
        footer={
          pagination ? (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              itemLabel="events"
              onPageChange={setPage}
            />
          ) : null
        }
      />
    </div>
  );
}
