'use client';

import * as React from 'react';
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
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface DebtRadarItem {
  ruleId: string;
  ruleCode: string;
  name: string;
  status: string;
  severity: Severity;
  version: number;
  totalAlerts: number;
  falsePositives: number;
  falsePositiveRate: number;
  replayCount: number;
  ageDays: number;
  debtScore: number;
  priority: Severity;
  factors: string[];
}

interface DebtRadarResponse {
  summary: {
    totalRules: number;
    highDebtCount: number;
    untestedCount: number;
    averageDebtScore: number;
  };
  items: DebtRadarItem[];
}

export default function DetectionDebtRadarPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const query = useQuery({
    queryKey: ['debt-radar', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<DebtRadarResponse>('/replay-lab/debt-radar'),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to inspect detection rule hygiene and heuristic debt scores."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  if (query.isLoading) return <LoadingState label="Computing transparent debt heuristics..." />;
  if (query.error || !query.data) {
    return (
      <ErrorState
        title="Unable to compute Debt Radar"
        description={query.error instanceof Error ? query.error.message : 'Request failed'}
      />
    );
  }

  const { summary, items } = query.data;

  const columns: DataTableColumn<DebtRadarItem>[] = [
    {
      key: 'code',
      header: 'Rule ID',
      className: 'min-w-[92px] font-mono text-xs text-[#475569]',
      render: (r) => r.ruleCode,
    },
    { key: 'name', header: 'Rule', className: 'font-medium', render: (r) => r.name },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'score',
      header: 'Debt Score',
      className: 'font-mono text-xs font-semibold',
      render: (r) => `${r.debtScore}/100`,
    },
    { key: 'priority', header: 'Priority', render: (r) => <SeverityBadge severity={r.priority} /> },
    {
      key: 'fp',
      header: 'FP Rate',
      className: 'font-mono text-xs',
      render: (r) => `${r.falsePositiveRate}%`,
    },
    {
      key: 'replays',
      header: 'Replays',
      className: 'font-mono text-xs',
      render: (r) => r.replayCount,
    },
    {
      key: 'factors',
      header: 'Heuristic Factors',
      className: 'whitespace-normal',
      render: (r) =>
        r.factors.length === 0 ? (
          <Badge variant="success">Healthy</Badge>
        ) : (
          <div className="flex flex-wrap gap-1 py-1">
            {r.factors.map((f) => (
              <span
                key={f}
                className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] text-[#475569]"
              >
                {f}
              </span>
            ))}
          </div>
        ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="DETECT / HYGIENE"
        title="Detection Debt Radar"
        description="Transparent heuristic ranking of noisy, stale, untested, or inactive detection rules based on real alert & replay telemetry."
        actions={
          <Link
            href="/detect/replay-lab"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Open Replay Lab
          </Link>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Rules Evaluated</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.totalRules}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">High-Debt Rules (≥45)</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#C2410C]">
            {summary.highDebtCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Untested in Replay Lab</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.untestedCount}
          </div>
        </div>
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs text-[#64748B]">Average Debt Score</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
            {summary.averageDebtScore}/100
          </div>
        </div>
      </section>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(r) => r.ruleId}
        emptyTitle="No detection rules found"
        emptyDescription="Author detection rules to evaluate hygiene and debt heuristics."
      />
    </div>
  );
}
