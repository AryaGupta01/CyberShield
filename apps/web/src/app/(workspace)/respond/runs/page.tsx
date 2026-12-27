'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, DataTable, EmptyState, PageHeader, type DataTableColumn } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface RunRow {
  id: string;
  playbookName: string;
  mode: string;
  status: string;
  triggeredBy: string;
  summary: string;
  startedAt: string;
}

export default function AutomationRunsPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['playbook-runs', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<RunRow[]>('/playbooks/runs'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view automation runs."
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

  const cols: DataTableColumn<RunRow>[] = [
    {
      key: 'time',
      header: 'Started (UTC)',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => new Date(r.startedAt).toISOString().replace('T', ' ').slice(0, 19),
    },
    { key: 'name', header: 'Playbook', className: 'font-medium', render: (r) => r.playbookName },
    {
      key: 'mode',
      header: 'Mode',
      render: (r) => <Badge variant={r.mode === 'DRY_RUN' ? 'info' : 'warning'}>{r.mode}</Badge>,
    },
    { key: 'status', header: 'Status', render: (r) => <Badge>{r.status}</Badge> },
    {
      key: 'by',
      header: 'Triggered By',
      className: 'text-xs text-[#475569]',
      render: (r) => r.triggeredBy,
    },
    {
      key: 'summary',
      header: 'Summary',
      className: 'text-xs text-[#475569]',
      render: (r) => r.summary,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="RESPOND / SOAR"
        title="Automation Runs"
        description="Audit trail of dry-run simulations and approval-gated playbook executions."
      />
      <DataTable
        columns={cols}
        data={q.data ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.error instanceof Error ? q.error.message : null}
        onRetry={() => void q.refetch()}
        emptyTitle="No runs yet"
        emptyDescription="Trigger a playbook dry-run to inspect execution logs."
      />
    </div>
  );
}
