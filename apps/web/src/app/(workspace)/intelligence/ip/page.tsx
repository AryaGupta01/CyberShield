'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, EmptyState, FormField, Input, PageHeader } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IpLookupResponse {
  ip: string;
  iocs: Array<{ id: string; value: string; confidence: number; source: string }>;
  alertsCount: number;
  eventsCount: number;
}

export default function IpIntelligencePage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [inputIp, setInputIp] = React.useState('');
  const [queryIp, setQueryIp] = React.useState('');

  const q = useQuery({
    queryKey: ['ip-intel', org?.id, queryIp],
    enabled: Boolean(token && org?.id && queryIp),
    queryFn: () =>
      apiClient.get<IpLookupResponse>(`/intelligence/ip?ip=${encodeURIComponent(queryIp)}`),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in for internal IP lookups."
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

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="INTELLIGENCE / ENRICHMENT"
        title="IP Intelligence"
        description="Privacy-safe internal lookup against tenant IOCs, alerts, and ingested events (no private data sent externally)."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQueryIp(inputIp.trim());
        }}
        className="flex flex-wrap items-end gap-2 rounded-[8px] border border-[#E2E8F0] bg-white p-4"
      >
        <div className="w-72">
          <FormField label="IP Address" htmlFor="ip-q">
            <Input
              id="ip-q"
              value={inputIp}
              onChange={(e) => setInputIp(e.target.value)}
              placeholder="198.51.100.42"
            />
          </FormField>
        </div>
        <Button type="submit" variant="primary" size="md">
          Lookup
        </Button>
      </form>
      {q.data ? (
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Matching IOCs</div>
            <div className="mt-1 font-mono text-2xl font-semibold">{q.data.iocs.length}</div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Related Alerts</div>
            <div className="mt-1 font-mono text-2xl font-semibold">{q.data.alertsCount}</div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Related Events</div>
            <div className="mt-1 font-mono text-2xl font-semibold">{q.data.eventsCount}</div>
          </div>
          {q.data.iocs.length > 0 ? (
            <div className="sm:col-span-3 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              Known indicator match:{' '}
              <Badge variant="error">{q.data.iocs[0]!.confidence}% confidence</Badge> (
              {q.data.iocs[0]!.source})
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
