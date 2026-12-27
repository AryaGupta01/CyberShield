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
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface FrameworkRow {
  framework: string;
  total: number;
  implemented: number;
  inProgress: number;
  exception: number;
  notAssessed: number;
}
interface ComplianceResponse {
  disclaimer: string;
  frameworks: FrameworkRow[];
}

export default function CompliancePage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['compliance', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<ComplianceResponse>('/governance/compliance'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view framework compliance posture."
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
  if (q.isLoading) return <LoadingState label="Aggregating framework controls..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load compliance summary"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const cols: DataTableColumn<FrameworkRow>[] = [
    {
      key: 'fw',
      header: 'Framework',
      render: (r) => <Badge variant="info">{r.framework.replace(/_/g, ' ')}</Badge>,
    },
    {
      key: 'total',
      header: 'Total Controls',
      className: 'font-mono text-xs',
      render: (r) => r.total,
    },
    {
      key: 'imp',
      header: 'Implemented',
      className: 'font-mono text-xs text-[#166534]',
      render: (r) => r.implemented,
    },
    {
      key: 'prog',
      header: 'In Progress',
      className: 'font-mono text-xs text-[#A16207]',
      render: (r) => r.inProgress,
    },
    {
      key: 'exc',
      header: 'Exceptions',
      className: 'font-mono text-xs text-[#991B1B]',
      render: (r) => r.exception,
    },
    {
      key: 'na',
      header: 'Not Assessed',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => r.notAssessed,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="GOVERNANCE / COMPLIANCE"
        title="Compliance"
        description={q.data.disclaimer}
        actions={
          <Link
            href="/governance/controls"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Manage controls
          </Link>
        }
      />
      <DataTable columns={cols} data={q.data.frameworks} rowKey={(r) => r.framework} />
    </div>
  );
}
