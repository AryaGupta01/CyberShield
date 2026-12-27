'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface ExecutiveResponse {
  metrics: {
    totalIncidents: number;
    closedIncidents: number;
    closureRatePercent: number | null;
    openAlerts: number;
    openCriticalVulnerabilities: number;
    totalControls: number;
    implementedControls: number;
    controlCoveragePercent: number | null;
    activeSources: number;
    totalEvents: number;
  };
}

export default function ExecutiveDashboardPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);

  const q = useQuery({
    queryKey: ['executive', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<ExecutiveResponse>('/analytics/executive'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view executive security metrics."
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
  if (q.isLoading) return <LoadingState label="Aggregating executive posture..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load executive summary"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const m = q.data.metrics;
  const cards = [
    {
      label: 'Incident Closure Rate',
      value: m.closureRatePercent === null ? 'No data' : `${m.closureRatePercent}%`,
      sub: `${m.closedIncidents}/${m.totalIncidents} closed`,
    },
    {
      label: 'Control Implementation',
      value: m.controlCoveragePercent === null ? 'No data' : `${m.controlCoveragePercent}%`,
      sub: `${m.implementedControls}/${m.totalControls} controls`,
    },
    { label: 'Open Alerts', value: String(m.openAlerts), sub: 'Active triage queue' },
    {
      label: 'Critical Open CVEs',
      value: String(m.openCriticalVulnerabilities),
      sub: 'Authorized findings',
    },
    { label: 'Active Sources', value: String(m.activeSources), sub: 'Connected telemetry' },
    { label: 'Total Events Ingested', value: String(m.totalEvents), sub: 'Stored in MongoDB' },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="WORKSPACE / REPORTING"
        title="Executive Dashboard"
        description={`Live leadership summary for ${org.name}. Missing denominators display "No data" rather than misleading zeros.`}
        actions={
          <Link
            href="/governance/reports"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Snapshot Reports
          </Link>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
            <div className="text-xs font-medium text-[#64748B]">{c.label}</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A]">{c.value}</div>
            <div className="mt-1 text-xs text-[#64748B]">{c.sub}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
