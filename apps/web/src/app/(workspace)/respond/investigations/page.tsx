'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  DataTable,
  EmptyState,
  PageHeader,
  SeverityBadge,
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface InvRow {
  id: string;
  incidentCode: string;
  title: string;
  severity: Severity;
  status: string;
  updatedAt: string;
}

export default function InvestigationWorkspacePage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['investigations', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<{ items: InvRow[] }>('/incidents?status=INVESTIGATING&limit=25'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view active investigations."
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

  const cols: DataTableColumn<InvRow>[] = [
    {
      key: 'code',
      header: 'Case ID',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.incidentCode,
    },
    {
      key: 'title',
      header: 'Title',
      className: 'font-medium',
      render: (r) => (
        <Link href="/respond/time-machine" className="text-[#2563EB] hover:underline">
          {r.title}
        </Link>
      ),
    },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'upd',
      header: 'Updated (UTC)',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => new Date(r.updatedAt).toISOString().replace('T', ' ').slice(0, 19),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="RESPOND / INVESTIGATION"
        title="Investigation Workspace"
        description="Active incidents currently in INVESTIGATING state. Click any case to reconstruct its timeline in Time Machine."
        actions={
          <Link
            href="/respond/evidence"
            className="inline-flex h-[34px] items-center rounded-[6px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A]"
          >
            Evidence Vault
          </Link>
        }
      />
      <DataTable
        columns={cols}
        data={q.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        emptyTitle="No active investigations"
        emptyDescription="Move an incident to INVESTIGATING status to focus on it here."
      />
    </div>
  );
}
