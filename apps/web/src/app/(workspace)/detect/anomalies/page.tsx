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

interface AnomalyBucket {
  bucket: string;
  eventCount: number;
  zScore: number;
  isAnomaly: boolean;
  explanation: string;
}

interface AnomalyResponse {
  baseline: {
    meanPerHour: number;
    stdDev: number;
    bucketsAnalyzed: number;
    anomalyCount: number;
    method: string;
  };
  buckets: AnomalyBucket[];
}

export default function AnomalyDetectionPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);

  const q = useQuery({
    queryKey: ['anomalies', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<AnomalyResponse>('/analytics/anomalies'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view statistical anomaly baselines."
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
  if (q.isLoading) return <LoadingState label="Computing 7-day statistical baseline..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load anomalies"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const { baseline, buckets } = q.data;
  const cols: DataTableColumn<AnomalyBucket>[] = [
    {
      key: 'bucket',
      header: 'Hour Bucket (UTC)',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.bucket,
    },
    { key: 'count', header: 'Events', className: 'font-mono text-xs', render: (r) => r.eventCount },
    { key: 'z', header: 'Z-Score', className: 'font-mono text-xs', render: (r) => `${r.zScore}σ` },
    {
      key: 'flag',
      header: 'Classification',
      render: (r) => (
        <Badge variant={r.isAnomaly ? 'warning' : 'muted'}>
          {r.isAnomaly ? 'Statistical Outlier' : 'Normal'}
        </Badge>
      ),
    },
    {
      key: 'exp',
      header: 'Explanation',
      className: 'text-xs text-[#475569]',
      render: (r) => r.explanation,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="DETECT / ANALYTICS"
        title="Anomaly Detection"
        description={`Method: ${baseline.method}. Highlights statistical volume outliers — NOT guaranteed attack verdicts.`}
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Mean / Hour</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{baseline.meanPerHour}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Std Deviation</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{baseline.stdDev}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Buckets Analyzed</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{baseline.bucketsAnalyzed}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Outliers Found</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#C2410C]">
            {baseline.anomalyCount}
          </div>
        </div>
      </section>
      <DataTable
        columns={cols}
        data={buckets}
        rowKey={(r) => r.bucket}
        density="compact"
        emptyTitle="No hourly event data yet"
        emptyDescription="Ingest events across multiple hours to establish a statistical baseline."
      />
    </div>
  );
}
