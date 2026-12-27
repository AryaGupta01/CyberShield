'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface NetworkRow {
  sourceIp: string;
  eventCount: number;
  lastSeen: string;
}

export default function NetworkActivityPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['network-activity', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<NetworkRow[]>('/intelligence/network'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view source IP traffic summaries."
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
  if (q.isLoading) return <LoadingState label="Aggregating source IP activity..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load network activity"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const cols: DataTableColumn<NetworkRow>[] = [
    {
      key: 'ip',
      header: 'Source IP',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.sourceIp,
    },
    {
      key: 'count',
      header: 'Event Count',
      className: 'font-mono text-xs',
      render: (r) => r.eventCount,
    },
    {
      key: 'last',
      header: 'Last Seen (UTC)',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => new Date(r.lastSeen).toISOString().replace('T', ' ').slice(0, 19),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="MONITOR / NETWORK"
        title="Network Activity"
        description="Top source IP addresses aggregated from live ingested security events."
      />
      <DataTable
        columns={cols}
        data={q.data}
        rowKey={(r) => r.sourceIp}
        emptyTitle="No IP telemetry yet"
        emptyDescription="Ingest events with sourceIp fields to see traffic summaries."
      />
    </div>
  );
}
