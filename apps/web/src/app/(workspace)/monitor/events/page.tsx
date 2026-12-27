'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  DataTable,
  Drawer,
  EmptyState,
  FilterDropdown,
  Input,
  PageHeader,
  Pagination,
  SeverityBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface EventRow {
  id: string;
  eventId: string;
  category: string;
  action: string;
  outcome: string;
  severity: Severity;
  actorId: string | null;
  sourceIp: string | null;
  destinationIp: string | null;
  message: string;
  attributes: Record<string, unknown>;
  eventTime: string;
}

export default function LogExplorerPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const [search, setSearch] = React.useState('');
  const [severity, setSeverity] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<EventRow | null>(null);

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), limit: '20' });
    if (search.trim()) p.set('search', search.trim());
    if (severity) p.set('severity', severity);
    return p.toString();
  }, [page, search, severity]);

  const eventsQuery = useQuery({
    queryKey: ['events', activeOrganization?.id, qs],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.getWithMeta<EventRow[]>(`/events?${qs}`),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to search normalized security events."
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

  const columns: DataTableColumn<EventRow>[] = [
    {
      key: 'eventTime',
      header: 'Timestamp (UTC)',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => new Date(r.eventTime).toISOString().replace('T', ' ').slice(0, 19),
    },
    { key: 'severity', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    {
      key: 'action',
      header: 'Action',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.action,
    },
    { key: 'category', header: 'Category', render: (r) => <Badge>{r.category}</Badge> },
    {
      key: 'sourceIp',
      header: 'Source IP',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.sourceIp ?? '—',
    },
    {
      key: 'message',
      header: 'Message',
      className: 'max-w-xs truncate text-xs text-[#475569]',
      render: (r) => r.message || '—',
    },
  ];

  const pagination = eventsQuery.data?.meta.pagination;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="MONITOR / TELEMETRY"
        title="Log Explorer"
        description="Search and inspect ingested security events in the active organization."
      />
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search action, IP, actor, message"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="h-8 w-72 text-xs"
        />
        <FilterDropdown
          label="Severity"
          value={severity}
          options={[
            { value: 'CRITICAL', label: 'Critical' },
            { value: 'HIGH', label: 'High' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'LOW', label: 'Low' },
            { value: 'INFO', label: 'Info' },
          ]}
          onChange={(val) => {
            setSeverity(val);
            setPage(1);
          }}
        />
      </div>
      <DataTable
        columns={columns}
        data={eventsQuery.data?.data ?? []}
        rowKey={(r) => r.id}
        density="compact"
        loading={eventsQuery.isLoading}
        error={eventsQuery.error instanceof Error ? eventsQuery.error.message : null}
        onRetry={() => void eventsQuery.refetch()}
        onRowClick={(r) => setSelected(r)}
        emptyTitle="No events ingested yet"
        emptyDescription="Send events to POST /api/v1/events/ingest using a Data Source API key."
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

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.action ?? ''}
        subtitle={selected ? `Event ID: ${selected.eventId}` : undefined}
      >
        {selected ? (
          <pre className="overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#0F172A]">
            {JSON.stringify(selected, null, 2)}
          </pre>
        ) : null}
      </Drawer>
    </div>
  );
}
