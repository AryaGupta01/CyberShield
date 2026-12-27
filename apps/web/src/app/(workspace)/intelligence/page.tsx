'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IntelSummary {
  totalIocs: number;
  highConfidenceCount: number;
  byType: Array<{ type: string; count: number }>;
}

export default function ThreatIntelligencePage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['intel-summary', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<IntelSummary>('/intelligence/summary'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view threat intelligence overview."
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
  if (q.isLoading) return <LoadingState label="Loading indicator summary..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load summary"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="INTELLIGENCE / THREAT FEEDS"
        title="Threat Intelligence"
        description="Live summary of tenant-scoped indicators. External STIX/TAXII feed polling is scheduled as a background worker."
        actions={
          <Link
            href="/intelligence/iocs"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Manage IOCs
          </Link>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Total IOCs</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{q.data.totalIocs}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">High Conf (≥80%)</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#991B1B]">
            {q.data.highConfidenceCount}
          </div>
        </div>
        {q.data.byType.map((b) => (
          <div key={b.type} className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">{b.type}</div>
            <div className="mt-1 font-mono text-2xl font-semibold">{b.count}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
