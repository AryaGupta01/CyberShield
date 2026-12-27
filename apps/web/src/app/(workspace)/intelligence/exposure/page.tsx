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

interface ExposureItem {
  id: string;
  cveId: string;
  title: string;
  assetHostname: string;
  assetCriticality: string;
  cvssScore: number;
  priorityScore: number;
  status: string;
}

export default function ExposureManagementPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['exposure', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<{ items: ExposureItem[] }>('/intelligence/exposure'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view risk-prioritized exposures."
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
  if (q.isLoading)
    return <LoadingState label="Prioritizing vulnerabilities by asset criticality..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load exposures"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const cols: DataTableColumn<ExposureItem>[] = [
    {
      key: 'cve',
      header: 'CVE',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.cveId,
    },
    { key: 'title', header: 'Finding', className: 'font-medium', render: (r) => r.title },
    {
      key: 'asset',
      header: 'Asset',
      className: 'font-mono text-xs',
      render: (r) => r.assetHostname,
    },
    {
      key: 'crit',
      header: 'Asset Criticality',
      render: (r) => <Badge>{r.assetCriticality}</Badge>,
    },
    {
      key: 'cvss',
      header: 'CVSS',
      className: 'font-mono text-xs',
      render: (r) => r.cvssScore.toFixed(1),
    },
    {
      key: 'prio',
      header: 'Priority Score',
      className: 'font-mono text-xs font-semibold text-[#991B1B]',
      render: (r) => `${r.priorityScore}/10`,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="INTELLIGENCE / EXPOSURE"
        title="Exposure Management"
        description="Open vulnerabilities ranked by CVSS score combined with asset criticality."
      />
      <DataTable
        columns={cols}
        data={q.data.items}
        rowKey={(r) => r.id}
        emptyTitle="No open exposures"
        emptyDescription="Register assets and authorized CVE findings to compute risk priority."
      />
    </div>
  );
}
