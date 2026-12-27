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
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface TaskRow {
  id: string;
  kind: 'APPROVAL' | 'INCIDENT' | 'ALERT';
  title: string;
  status: string;
  href: string;
  updatedAt: string;
}

interface TasksResponse {
  summary: {
    pendingApprovals: number;
    openIncidents: number;
    openAlerts: number;
    totalTasks: number;
  };
  tasks: TaskRow[];
}

export default function MyTasksPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);

  const q = useQuery({
    queryKey: ['my-tasks', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<TasksResponse>('/analytics/tasks'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view your operational queue."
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
  if (q.isLoading) return <LoadingState label="Loading pending tasks..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load tasks"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const { summary, tasks } = q.data;
  const cols: DataTableColumn<TaskRow>[] = [
    {
      key: 'kind',
      header: 'Type',
      render: (r) => (
        <Badge
          variant={r.kind === 'APPROVAL' ? 'warning' : r.kind === 'INCIDENT' ? 'info' : 'muted'}
        >
          {r.kind}
        </Badge>
      ),
    },
    {
      key: 'title',
      header: 'Work Item',
      className: 'font-medium',
      render: (r) => (
        <Link href={r.href} className="text-[#2563EB] hover:underline">
          {r.title}
        </Link>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'updated',
      header: 'Updated (UTC)',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => new Date(r.updatedAt).toISOString().replace('T', ' ').slice(0, 19),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="WORKSPACE / OPERATIONS"
        title="My Tasks"
        description="Unified live queue of pending approvals, open incidents, and untriaged alerts."
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Total Action Items</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{summary.totalTasks}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Pending Approvals</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#A16207]">
            {summary.pendingApprovals}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Open Incidents</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#2563EB]">
            {summary.openIncidents}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Open Alerts</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{summary.openAlerts}</div>
        </div>
      </section>
      <DataTable
        columns={cols}
        data={tasks}
        rowKey={(r) => r.id}
        emptyTitle="All clear"
        emptyDescription="No pending approvals, incidents, or open alerts right now."
      />
    </div>
  );
}
