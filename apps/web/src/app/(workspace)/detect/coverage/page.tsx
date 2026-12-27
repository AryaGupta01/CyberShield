'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  FilterDropdown,
  LoadingState,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface CoverageResponse {
  summary: {
    modeledCoveragePercent: number;
    activeSourcesCount: number;
    staleSourcesCount: number;
    enabledRulesCount: number;
    verifiedRulesCount: number;
    assetsCount: number;
    criticalAssetsCount: number;
    implementedControlsCount: number;
    observedCategories: string[];
    simulatedExcludedSourceId: string | null;
  };
  sources: Array<{
    id: string;
    name: string;
    type: string;
    status: string;
    eventsIngestedCount: number;
    stale: boolean;
  }>;
  rules: Array<{
    id: string;
    ruleCode: string;
    name: string;
    conditionField: string;
    verifiedByEvents: boolean;
    status: 'VERIFIED' | 'MODELED_ONLY';
  }>;
}

export default function SecurityCoveragePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const [excludeSourceId, setExcludeSourceId] = React.useState('');

  const qs = excludeSourceId ? `?excludeSourceId=${encodeURIComponent(excludeSourceId)}` : '';
  const query = useQuery({
    queryKey: ['coverage', activeOrganization?.id, excludeSourceId],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<CoverageResponse>(`/coverage${qs}`),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to analyze telemetry blind spots and modeled coverage."
        action={
          <Link href="/login" className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white">
            Sign in
          </Link>
        }
      />
    );
  }

  if (query.isLoading) return <LoadingState label="Computing digital twin coverage..." />;
  if (query.error || !query.data) {
    return (
      <ErrorState
        title="Unable to compute coverage"
        description={query.error instanceof Error ? query.error.message : 'Request failed'}
      />
    );
  }

  const { summary, sources, rules } = query.data;

  const sourceCols: DataTableColumn<CoverageResponse['sources'][number]>[] = [
    { key: 'name', header: 'Source', className: 'font-medium', render: (r) => r.name },
    { key: 'type', header: 'Type', render: (r) => <Badge>{r.type}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'events', header: 'Events', className: 'font-mono text-xs', render: (r) => r.eventsIngestedCount },
    {
      key: 'fresh',
      header: 'Sensor Health',
      render: (r) => (
        <Badge variant={r.stale ? 'warning' : 'success'}>{r.stale ? 'Stale / No heartbeat' : 'Healthy'}</Badge>
      ),
    },
  ];

  const ruleCols: DataTableColumn<CoverageResponse['rules'][number]>[] = [
    { key: 'code', header: 'Rule ID', className: 'font-mono text-xs text-[#475569]', render: (r) => r.ruleCode },
    { key: 'name', header: 'Rule', className: 'font-medium', render: (r) => r.name },
    { key: 'field', header: 'Required Field', className: 'font-mono text-xs', render: (r) => r.conditionField },
    {
      key: 'verified',
      header: 'Coverage Type',
      render: (r) => (
        <Badge variant={r.verifiedByEvents ? 'success' : 'info'}>
          {r.verifiedByEvents ? 'Verified Detection' : 'Modeled Only'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="DETECT / DIGITAL TWIN"
        title="Security Coverage"
        description="Distinguishes modeled coverage from verified detections. Simulate removing a source to measure blind-spot impact."
      />

      <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-[#E2E8F0] bg-white p-4">
        <span className="text-xs font-medium text-[#0F172A]">Source-Removal Simulation:</span>
        <FilterDropdown
          label="None (Current state)"
          value={excludeSourceId}
          options={sources.map((s) => ({ value: s.id, label: `Exclude: ${s.name}` }))}
          onChange={setExcludeSourceId}
        />
        {excludeSourceId ? (
          <Badge variant="warning">Simulation active — live sources unaffected</Badge>
        ) : null}
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Modeled Coverage</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#2563EB]">
            {summary.modeledCoveragePercent}%
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Active Sources</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.activeSourcesCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Stale Sensors</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#C2410C]">
            {summary.staleSourcesCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Verified Rules</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#166534]">
            {summary.verifiedRulesCount}/{summary.enabledRulesCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Critical Assets</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.criticalAssetsCount}/{summary.assetsCount}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Telemetry Sources & Health</h2>
          <DataTable
            columns={sourceCols}
            data={sources}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No data sources"
            emptyDescription="Connect a source to populate coverage mapping."
          />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Rule Detection Verification</h2>
          <DataTable
            columns={ruleCols}
            data={rules}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No enabled rules"
            emptyDescription="Publish detection rules to measure verified detection coverage."
          />
        </div>
      </div>
    </div>
  );
}
