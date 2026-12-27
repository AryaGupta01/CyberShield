'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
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
  }>;
  recentIncidents: Array<{
    id: string;
    incidentCode: string;
    title: string;
    severity: Severity;
    status: string;
  }>;
}

export default function OverviewPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const query = useQuery({
    queryKey: ['overview', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<OverviewResponse>('/overview'),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view live security metrics for your organization."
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

  if (query.isLoading) return <LoadingState label="Loading live security posture..." />;
  if (query.error || !query.data) {
    return (
      <ErrorState
        title="Unable to load overview"
        description={query.error instanceof Error ? query.error.message : 'Request failed'}
      />
    );
  }

  const { kpis, alertsBySeverity, recentAlerts, recentIncidents } = query.data;
  const kpiCards = [
    { label: 'Open Alerts', value: kpis.openAlerts, href: '/detect/alerts' },
    { label: 'Open Incidents', value: kpis.openIncidents, href: '/respond/incidents' },
    { label: 'Active Sources', value: kpis.activeSources, href: '/monitor/sources' },
    { label: 'Events Ingested', value: kpis.eventsIngested, href: '/monitor/events' },
    { label: 'Enabled Rules', value: kpis.enabledRules, href: '/detect/rules' },
  ];

  const alertCols: DataTableColumn<OverviewResponse['recentAlerts'][number]>[] = [
    {
      key: 'code',
      header: 'ID',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.alertCode,
    },
    { key: 'title', header: 'Title', className: 'font-medium', render: (r) => r.title },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  const incCols: DataTableColumn<OverviewResponse['recentIncidents'][number]>[] = [
    {
      key: 'code',
      header: 'ID',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.incidentCode,
    },
    { key: 'title', header: 'Title', className: 'font-medium', render: (r) => r.title },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="WORKSPACE / SECURITY OVERVIEW"
        title="Overview"
        description={`Live operational posture for ${activeOrganization.name}`}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-[8px] border border-[#E2E8F0] bg-white p-4 hover:border-[#2563EB]"
          >
            <div className="text-xs font-medium text-[#64748B]">{card.label}</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0F172A]">
              {card.value}
            </div>
          </Link>
        ))}
      </section>

      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Alerts by Severity</h2>
        {alertsBySeverity.length === 0 ? (
          <p className="mt-3 text-xs text-[#64748B]">No alerts recorded yet.</p>
        ) : (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={alertsBySeverity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="severity" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Recent Alerts</h2>
          <DataTable
            columns={alertCols}
            data={recentAlerts}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No alerts yet"
            emptyDescription="Ingest events matching an enabled detection rule."
          />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Recent Incidents</h2>
          <DataTable
            columns={incCols}
            data={recentIncidents}
            rowKey={(r) => r.id}
            density="compact"
            emptyTitle="No incidents yet"
            emptyDescription="Create an incident or escalate an alert."
          />
        </div>
      </div>
    </div>
  );
}
