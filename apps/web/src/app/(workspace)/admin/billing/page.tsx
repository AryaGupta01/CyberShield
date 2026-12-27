'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface BillingResponse {
  organization: { name: string; retentionDays: number; dataRegion: string; storageMode: string };
  usage: {
    eventsIngested: number;
    activeSources: number;
    activeMembers: number;
    evidenceItems: number;
    evidenceBytes: number;
  };
  billingNote: string;
}

export default function BillingPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['billing', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<BillingResponse>('/governance/billing'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view live usage metering."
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
  if (q.isLoading) return <LoadingState label="Loading usage counters..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load billing usage"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const { organization, usage, billingNote } = q.data;
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="ADMINISTRATION / SUBSCRIPTION"
        title="Billing and Usage"
        description={`Live metering for ${organization.name} (${organization.storageMode} storage · ${organization.dataRegion})`}
      />
      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
        {billingNote}
      </div>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Events Ingested</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{usage.eventsIngested}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Active Sources</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{usage.activeSources}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Active Members</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{usage.activeMembers}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Evidence Bytes</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{usage.evidenceBytes}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Retention Window</div>
          <div className="mt-1 font-mono text-2xl font-semibold">{organization.retentionDays}d</div>
        </div>
      </section>
    </div>
  );
}
