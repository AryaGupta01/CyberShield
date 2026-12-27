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

interface ClusterRow {
  entityKey: string;
  sourceIp: string;
  alertCount: number;
  maxSeverity: Severity;
  riskScore: number;
  components: { severity: number; frequency: number; threatIntelMatch: number };
  matchedIoc: { value: string; confidence: number; source: string } | null;
  alertCodes: string[];
}

interface CorrelationResponse {
  summary: {
    totalAlertsAnalyzed: number;
    clusterCount: number;
    iocMatchedClusters: number;
  };
  clusters: ClusterRow[];
}

export default function CorrelationEnginePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const query = useQuery({
    queryKey: ['correlation', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<CorrelationResponse>('/correlation'),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view correlated alert clusters and risk score breakdowns."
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

  if (query.isLoading) return <LoadingState label="Correlating alerts by entity and IOCs..." />;
  if (query.error || !query.data) {
    return (
      <ErrorState
        title="Unable to correlate alerts"
        description={query.error instanceof Error ? query.error.message : 'Request failed'}
      />
    );
  }

  const { summary, clusters } = query.data;

  const cols: DataTableColumn<ClusterRow>[] = [
    {
      key: 'ip',
      header: 'Entity (Source IP)',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.sourceIp,
    },
    { key: 'count', header: 'Alerts', className: 'font-mono text-xs', render: (r) => r.alertCount },
    {
      key: 'sev',
      header: 'Peak Severity',
      render: (r) => <SeverityBadge severity={r.maxSeverity} />,
    },
    {
      key: 'risk',
      header: 'Risk Score',
      className: 'font-mono text-xs font-semibold',
      render: (r) => `${r.riskScore}/100`,
    },
    {
      key: 'weights',
      header: 'Score Breakdown',
      className: 'font-mono text-[11px] text-[#475569]',
      render: (r) =>
        `sev:${r.components.severity} freq:${r.components.frequency} ioc:${r.components.threatIntelMatch}`,
    },
    {
      key: 'ioc',
      header: 'Threat Intel',
      render: (r) =>
        r.matchedIoc ? (
          <Badge variant="error">IOC Match ({r.matchedIoc.confidence}%)</Badge>
        ) : (
          <Badge variant="muted">No IOC hit</Badge>
        ),
    },
    {
      key: 'codes',
      header: 'Linked Alerts',
      className: 'font-mono text-[11px] text-[#64748B]',
      render: (r) => r.alertCodes.join(', '),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="DETECT / CORRELATION"
        title="Correlation Engine"
        description="Groups alerts by source IP entity, cross-references tenant IOCs, and displays transparent risk score weights."
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Alerts Analyzed</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.totalAlertsAnalyzed}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Correlated Clusters</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.clusterCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">IOC-Matched Clusters</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#991B1B]">
            {summary.iocMatchedClusters}
          </div>
        </div>
      </section>

      <DataTable
        columns={cols}
        data={clusters}
        rowKey={(r) => r.entityKey}
        emptyTitle="No correlated clusters yet"
        emptyDescription="Trigger alerts from ingested telemetry to see entity grouping and IOC risk scores."
      />
    </div>
  );
}
