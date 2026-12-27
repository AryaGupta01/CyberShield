'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  EmptyState,
  FilterDropdown,
  PageHeader,
  Pagination,
  SeverityBadge,
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface AlertRow {
  id: string;
  alertCode: string;
  title: string;
  severity: Severity;
  status: string;
  riskScore: number;
  sourceIp: string | null;
  linkedIncidentId: string | null;
  lastSeenAt: string;
}

export default function AlertsPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [status, setStatus] = React.useState('');
  const [severity, setSeverity] = React.useState('');
  const [page, setPage] = React.useState(1);

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), limit: '15' });
    if (status) p.set('status', status);
    if (severity) p.set('severity', severity);
    return p.toString();
  }, [page, status, severity]);

  const alertsQuery = useQuery({
    queryKey: ['alerts', activeOrganization?.id, qs],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.getWithMeta<AlertRow[]>(`/alerts?${qs}`),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      apiClient.patch(`/alerts/${id}`, { status: nextStatus }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const escalateMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/alerts/${id}/escalate`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to triage security alerts."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const columns: DataTableColumn<AlertRow>[] = [
    {
      key: 'code',
      header: 'Alert ID',
      className: 'min-w-[96px] font-mono text-xs text-[#475569]',
      render: (r) => r.alertCode,
    },
    { key: 'title', header: 'Title', className: 'w-full font-medium', render: (r) => r.title },
    { key: 'severity', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'risk', header: 'Risk', className: 'font-mono text-xs', render: (r) => r.riskScore },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Triage',
      render: (r) =>
        can(PERMISSIONS.ALERTS_UPDATE) ? (
          <div className="flex items-center gap-1.5">
            {r.status === 'OPEN' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => updateMutation.mutate({ id: r.id, nextStatus: 'ACKNOWLEDGED' })}
              >
                Ack
              </Button>
            ) : null}
            {!r.linkedIncidentId && can(PERMISSIONS.INCIDENTS_CREATE) ? (
              <Button variant="primary" size="sm" onClick={() => escalateMutation.mutate(r.id)}>
                Escalate
              </Button>
            ) : null}
            {r.status !== 'FALSE_POSITIVE' && r.status !== 'CLOSED' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => updateMutation.mutate({ id: r.id, nextStatus: 'FALSE_POSITIVE' })}
              >
                FP
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  const pagination = alertsQuery.data?.meta.pagination;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="DETECT / ALERT OPERATIONS"
        title="Security Alerts"
        description="Real-time alerts triggered by enabled detection rules. Escalate directly into tracked incidents."
      />
      <div className="flex flex-wrap items-center gap-2">
        <FilterDropdown
          label="Status"
          value={status}
          options={[
            { value: 'OPEN', label: 'Open' },
            { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
            { value: 'INVESTIGATING', label: 'Investigating' },
            { value: 'CLOSED', label: 'Closed' },
            { value: 'FALSE_POSITIVE', label: 'False Positive' },
          ]}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <FilterDropdown
          label="Severity"
          value={severity}
          options={[
            { value: 'CRITICAL', label: 'Critical' },
            { value: 'HIGH', label: 'High' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'LOW', label: 'Low' },
          ]}
          onChange={(v) => {
            setSeverity(v);
            setPage(1);
          }}
        />
      </div>
      <DataTable
        columns={columns}
        data={alertsQuery.data?.data ?? []}
        rowKey={(r) => r.id}
        loading={alertsQuery.isLoading}
        error={alertsQuery.error instanceof Error ? alertsQuery.error.message : null}
        onRetry={() => void alertsQuery.refetch()}
        emptyTitle="No alerts triggered"
        emptyDescription="Publish a detection rule and ingest matching events to see live alerts here."
        footer={
          pagination ? (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              itemLabel="alerts"
              onPageChange={setPage}
            />
          ) : null
        }
      />
    </div>
  );
}
