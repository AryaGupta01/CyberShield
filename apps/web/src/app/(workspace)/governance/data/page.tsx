'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface DataGovResponse {
  policy: { dataRegion: string; retentionDays: number; storageMode: string };
  lifecycle: { totalEvents: number; heldEvidence: number; standardEvidence: number };
}

export default function DataGovernancePage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['data-gov', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<DataGovResponse>('/governance/data'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to inspect data governance policies."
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
  if (q.isLoading) return <LoadingState label="Loading retention policy..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load data governance"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const { policy, lifecycle } = q.data;
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="GOVERNANCE / LIFECYCLE"
        title="Data Governance"
        description="Tenant residency, retention configuration, and legal hold counts."
        actions={
          <Link
            href="/admin/settings"
            className="inline-flex h-[34px] items-center rounded-[6px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A]"
          >
            Edit retention
          </Link>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Data Region</div>
          <div className="mt-2">
            <Badge variant="info">{policy.dataRegion}</Badge>
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Retention Policy</div>
          <div className="mt-2 font-mono text-2xl font-semibold">{policy.retentionDays} days</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Storage Mode</div>
          <div className="mt-2">
            <Badge>{policy.storageMode}</Badge>
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Total Stored Events</div>
          <div className="mt-2 font-mono text-2xl font-semibold">{lifecycle.totalEvents}</div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Evidence Under Legal Hold</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#A16207]">
            {lifecycle.heldEvidence}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Standard Evidence</div>
          <div className="mt-2 font-mono text-2xl font-semibold">{lifecycle.standardEvidence}</div>
        </div>
      </section>
    </div>
  );
}
