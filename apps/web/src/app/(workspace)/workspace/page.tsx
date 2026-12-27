'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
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

interface OverviewResponse {
  kpis: {
    openAlerts: number;
    openIncidents: number;
    activeSources: number;
    eventsIngested: number;
    enabledRules: number;
  };
  alertsBySeverity: Array<{ severity: string; count: number }>;
  recentAlerts: Array<{
    id: string;
    alertCode: string;
    title: string;
    severity: Severity;
    status: string;
    lastSeenAt: string;
  }>;
  recentIncidents: Array<{
    id: string;
    incidentCode: string;
    title: string;
    severity: Severity;
    status: string;
    updatedAt: string;
  }>;
}

interface AnomaliesResponse {
  buckets: Array<{ bucket: string; eventCount: number }>;
}

interface TasksResponse {
  summary: {
    pendingApprovals: number;
    openIncidents: number;
    openAlerts: number;
    totalTasks: number;
  };
}

interface CoverageResponse {
  summary: {
    modeledCoveragePercent: number;
    activeSourcesCount: number;
    staleSourcesCount: number;
  };
}

const SEVERITY_BARS = [
  { key: 'CRITICAL', label: 'Critical', color: '#DC2626' },
  { key: 'HIGH', label: 'High', color: '#EA580C' },
  { key: 'MEDIUM', label: 'Medium', color: '#D97706' },
  { key: 'LOW', label: 'Low', color: '#2563EB' },
  { key: 'INFO', label: 'Informational', color: '#64748B' },
] as const;

function formatUtcTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
}

/**
 * SOC Workspace matched to Figma node 2:821 ("SOC Workspace" — 2×4 KPI grid,
 * 2:1 event activity + alert severity distribution row, 2-column tables row,
 * and compact bottom operational strip). 100% live MongoDB data, zero fake numbers.
 */
export default function SocWorkspacePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const overviewQ = useQuery({
    queryKey: ['overview', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<OverviewResponse>('/overview'),
  });

  const anomaliesQ = useQuery({
    queryKey: ['anomalies', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<AnomaliesResponse>('/analytics/anomalies'),
  });

  const tasksQ = useQuery({
    queryKey: ['my-tasks', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<TasksResponse>('/analytics/tasks'),
  });

  const coverageQ = useQuery({
    queryKey: ['coverage', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<CoverageResponse>('/coverage'),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to open the live CyberShield SOC Workspace."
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

  if (overviewQ.isLoading) return <LoadingState label="Loading SOC Workspace..." />;
  if (overviewQ.error || !overviewQ.data) {
    return (
      <ErrorState
        title="Unable to load SOC Workspace"
        description={overviewQ.error instanceof Error ? overviewQ.error.message : 'Request failed'}
      />
    );
  }

  const { kpis, alertsBySeverity, recentAlerts, recentIncidents } = overviewQ.data;
  const sevMap = new Map(alertsBySeverity.map((s) => [s.severity, s.count]));
  const criticalCount = sevMap.get('CRITICAL') ?? 0;
  const totalAlertsCount = alertsBySeverity.reduce((sum, s) => sum + s.count, 0);
  const pendingApprovals = tasksQ.data?.summary.pendingApprovals ?? 0;
  const totalTasks = tasksQ.data?.summary.totalTasks ?? 0;
  const staleSources = coverageQ.data?.summary.staleSourcesCount ?? 0;
  const modeledCoverage = coverageQ.data?.summary.modeledCoveragePercent ?? 0;

  const chartData = [...(anomaliesQ.data?.buckets ?? [])]
    .reverse()
    .slice(-24)
    .map((b) => ({
      hour: b.bucket.slice(11, 16),
      events: b.eventCount,
    }));

  const metricRow1 = [
    {
      label: 'Events processed',
      value: kpis.eventsIngested,
      note: 'Stored in MongoDB',
      href: '/monitor/events',
    },
    {
      label: 'Active security alerts',
      value: kpis.openAlerts,
      note: 'Open / investigating',
      href: '/detect/alerts',
    },
    {
      label: 'Critical alerts',
      value: criticalCount,
      note: 'Highest priority queue',
      href: '/detect/alerts',
    },
    {
      label: 'Enabled rules',
      value: kpis.enabledRules,
      note: 'Active detection rules',
      href: '/detect/rules',
    },
  ];

  const metricRow2 = [
    {
      label: 'Open incidents',
      value: kpis.openIncidents,
      note: 'Active case queue',
      href: '/respond/incidents',
    },
    {
      label: 'Connected sources',
      value: kpis.activeSources,
      note: `${Math.max(0, kpis.activeSources - staleSources)} healthy · ${staleSources} stale`,
      href: '/monitor/sources',
    },
    {
      label: 'Pending approvals',
      value: pendingApprovals,
      note: 'Awaiting human review',
      href: '/respond/approvals',
    },
    {
      label: 'Modeled coverage',
      value: `${modeledCoverage}%`,
      note: 'Digital twin heuristic',
      href: '/detect/coverage',
    },
  ];

  const alertCols: DataTableColumn<OverviewResponse['recentAlerts'][number]>[] = [
    {
      key: 'title',
      header: 'Detection',
      className: 'font-medium text-[#2563EB]',
      render: (r) => r.title,
    },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    {
      key: 'time',
      header: 'Detected',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => formatUtcTime(r.lastSeenAt),
    },
  ];

  const incidentCols: DataTableColumn<OverviewResponse['recentIncidents'][number]>[] = [
    {
      key: 'inc',
      header: 'Incident',
      className: 'font-medium text-[#2563EB]',
      render: (r) => `${r.incidentCode} · ${r.title}`,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'updated',
      header: 'Updated',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => formatUtcTime(r.updatedAt),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-3">
      {/* Page Heading matching Figma 2:1164 */}
      <PageHeader
        eyebrow="WORKSPACE / SECURITY OPERATIONS"
        title="SOC Workspace"
        description={`Live security posture across ${kpis.activeSources} connected sources · ${activeOrganization.name}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="md" onClick={() => void overviewQ.refetch()}>
              Refresh
            </Button>
            <Link
              href="/detect/replay-lab"
              className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              Replay Lab
            </Link>
          </div>
        }
      />

      {/* 2x4 KPI Grid matching Figma 2:1165 */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...metricRow1, ...metricRow2].map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="flex flex-col justify-between rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-3 transition-colors hover:border-[#2563EB]"
          >
            <span className="text-xs font-medium text-[#475569]">{card.label}</span>
            <span className="my-1 font-mono text-[28px] font-semibold leading-tight text-[#0F172A]">
              {card.value}
            </span>
            <span className="text-[11px] text-[#64748B]">{card.note}</span>
          </Link>
        ))}
      </section>

      {/* 2:1 Analytics Row matching Figma 2:1166 */}
      <section className="grid gap-3 lg:grid-cols-3">
        <div className="flex flex-col rounded-[8px] border border-[#E2E8F0] bg-white p-4 lg:col-span-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Security event activity</h2>
              <p className="text-xs text-[#64748B]">Hourly event volume · UTC</p>
            </div>
            <span className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569]">
              Hourly
            </span>
          </div>
          {chartData.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-xs text-[#64748B]">
              Ingest telemetry events to populate the hourly activity trend.
            </div>
          ) : (
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    width={32}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="events"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="#EFF6FF"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Alert severity distribution</h2>
          <p className="text-xs text-[#64748B]">{totalAlertsCount} alerts · all sources</p>
          <div className="mt-4 flex flex-col gap-3">
            {SEVERITY_BARS.map((bar) => {
              const count = sevMap.get(bar.key) ?? 0;
              const pct = totalAlertsCount > 0 ? Math.round((count / totalAlertsCount) * 100) : 0;
              return (
                <div
                  key={bar.key}
                  className="grid grid-cols-[88px_1fr_28px] items-center gap-2 text-xs"
                >
                  <span className="text-[#475569]">{bar.label}</span>
                  <div className="h-[7px] overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                  <span className="text-right font-mono font-medium text-[#0F172A]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2-Column Tables Row */}
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Recent alerts</h2>
              <p className="text-xs text-[#64748B]">Triage high-impact detections first</p>
            </div>
            <Link
              href="/detect/alerts"
              className="inline-flex h-8 items-center rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              View all alerts
            </Link>
          </div>
          <DataTable
            columns={alertCols}
            data={recentAlerts}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No alerts"
            emptyDescription="No detections triggered yet."
          />
        </div>

        <div className="flex flex-col gap-2 rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Active incidents</h2>
              <p className="text-xs text-[#64748B]">Cases requiring analyst attention</p>
            </div>
            <Link
              href="/respond/incidents"
              className="inline-flex h-8 items-center rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              View incidents
            </Link>
          </div>
          <DataTable
            columns={incidentCols}
            data={recentIncidents}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No incidents"
            emptyDescription="No active incidents right now."
          />
        </div>
      </section>

      {/* Bottom Compact Operational Strip */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/monitor/sources"
          className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5 hover:border-[#2563EB]"
        >
          <div className="text-xs font-semibold text-[#0F172A]">Source health</div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">
            {Math.max(0, kpis.activeSources - staleSources)} healthy · {staleSources} stale
          </div>
        </Link>
        <Link
          href="/respond/approvals"
          className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5 hover:border-[#2563EB]"
        >
          <div className="text-xs font-semibold text-[#0F172A]">Pending approvals</div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">
            {pendingApprovals} awaiting human decision
          </div>
        </Link>
        <Link
          href="/detect/debt-radar"
          className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5 hover:border-[#2563EB]"
        >
          <div className="text-xs font-semibold text-[#0F172A]">Detection Debt Radar</div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">
            Inspect rule hygiene &amp; FP heuristics
          </div>
        </Link>
        <Link
          href="/tasks"
          className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5 hover:border-[#2563EB]"
        >
          <div className="text-xs font-semibold text-[#0F172A]">Analyst tasks</div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">{totalTasks} open action items</div>
        </Link>
      </section>
    </div>
  );
}
