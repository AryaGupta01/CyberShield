'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, LoadingState, PageHeader, StatusBadge } from '@cybershield/ui';
import { webEnv } from '@/lib/env';

interface ReadyResponse {
  success: boolean;
  data: {
    status: string;
    version: string;
    uptimeSeconds: number;
    checks?: Record<string, string>;
  };
}

export default function SystemHealthPage() {
  const apiOrigin = webEnv.apiUrl.replace(/\/api\/v1\/?$/, '');

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    refetchInterval: 15_000,
    queryFn: async () => {
      const res = await fetch(`${apiOrigin}/health/ready`);
      return (await res.json()) as ReadyResponse;
    },
  });

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="MONITOR / INFRASTRUCTURE"
        title="System Health"
        description="Live readiness probes from the CyberShield API gateway (auto-refreshes every 15s)."
        actions={
          <Button variant="outline" size="md" onClick={() => void healthQuery.refetch()}>
            Refresh
          </Button>
        }
      />

      {healthQuery.isLoading ? (
        <LoadingState label="Probing API readiness..." />
      ) : healthQuery.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">API Status</div>
            <div className="mt-2">
              <StatusBadge status={healthQuery.data.data.status} />
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Version</div>
            <div className="mt-2 font-mono text-sm font-semibold text-[#0F172A]">
              v{healthQuery.data.data.version}
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Uptime</div>
            <div className="mt-2 font-mono text-sm font-semibold text-[#0F172A]">
              {healthQuery.data.data.uptimeSeconds}s
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Dependencies</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(healthQuery.data.data.checks ?? {}).map(([k, v]) => (
                <Badge key={k} variant={v === 'ok' ? 'success' : 'error'}>
                  {k}: {v}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
          Unable to reach API readiness endpoint at {apiOrigin}/health/ready
        </div>
      )}
    </div>
  );
}
