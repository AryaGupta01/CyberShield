'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SeverityBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface EdgeRow {
  id: string;
  sourceEntity: string;
  relation: string;
  alertCode: string;
  severity: Severity;
  targetIncident: string | null;
}

export default function EntityGraphPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['entity-graph', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<{ edgeCount: number; edges: EdgeRow[] }>('/intelligence/graph'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to explore entity relationships."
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
  if (q.isLoading) return <LoadingState label="Building observed entity graph..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load graph"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const cols: DataTableColumn<EdgeRow>[] = [
    {
      key: 'src',
      header: 'Source Entity',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.sourceEntity,
    },
    { key: 'rel', header: 'Relation', render: (r) => <Badge variant="info">{r.relation}</Badge> },
    { key: 'alt', header: 'Alert', className: 'font-mono text-xs', render: (r) => r.alertCode },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    {
      key: 'inc',
      header: 'Linked Incident',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.targetIncident ?? '—',
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="INTELLIGENCE / GRAPH"
        title="Entity Relationship Graph"
        description={`Observed tenant-scoped edges (${q.data.edgeCount} relationships linking source IPs, alerts, and incidents).`}
      />
      <DataTable
        columns={cols}
        data={q.data.edges}
        rowKey={(r) => r.id}
        emptyTitle="No relationships observed"
        emptyDescription="Trigger alerts from telemetry to populate entity relationships."
      />
    </div>
  );
}
