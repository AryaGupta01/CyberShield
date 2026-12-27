'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
  SeverityBadge,
  StatusBadge,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IncidentListItem {
  id: string;
  incidentCode: string;
  title: string;
}

interface TimelineEntry {
  id: string;
  occurredAt: string;
  kind: 'OBSERVED_FACT' | 'AUDIT_RECORD' | 'LINKED_ALERT' | 'EVIDENCE_ARTIFACT';
  title: string;
  detail: string;
  actor: string | null;
}

interface TimeMachineResponse {
  incident: {
    id: string;
    incidentCode: string;
    title: string;
    severity: Severity;
    currentStatus: string;
    createdAt: string;
  };
  asOf: string;
  timeline: TimelineEntry[];
}

const kindBadgeVariant = (kind: TimelineEntry['kind']) =>
  kind === 'OBSERVED_FACT'
    ? 'info'
    : kind === 'AUDIT_RECORD'
      ? 'muted'
      : kind === 'LINKED_ALERT'
        ? 'warning'
        : 'success';

export default function IncidentTimeMachinePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const [selectedId, setSelectedId] = React.useState('');
  const [asOfLocal, setAsOfLocal] = React.useState('');

  const listQuery = useQuery({
    queryKey: ['incidents-tm-list', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<{ items: IncidentListItem[] }>('/incidents?limit=50'),
  });

  React.useEffect(() => {
    if (!selectedId && listQuery.data?.items && listQuery.data.items.length > 0) {
      setSelectedId(listQuery.data.items[0]!.id);
    }
  }, [selectedId, listQuery.data]);

  const asOfIso = asOfLocal ? new Date(asOfLocal).toISOString() : '';
  const tmQuery = useQuery({
    queryKey: ['time-machine', activeOrganization?.id, selectedId, asOfIso],
    enabled: Boolean(accessToken && activeOrganization?.id && selectedId),
    queryFn: () =>
      apiClient.get<TimeMachineResponse>(
        `/time-machine/${selectedId}${asOfIso ? `?asOf=${encodeURIComponent(asOfIso)}` : ''}`,
      ),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to reconstruct historical incident timelines."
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

  const incidents = listQuery.data?.items ?? [];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="RESPOND / FORENSICS"
        title="Incident Time Machine"
        description="Reconstruct what was known at a selected point in time using immutable audit records, linked alerts, and evidence digests."
      />

      {incidents.length === 0 && !listQuery.isLoading ? (
        <EmptyState
          title="No incidents available"
          description="Create an incident to reconstruct its point-in-time timeline."
          action={
            <Link
              href="/respond/incidents"
              className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white"
            >
              Open Incidents
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-3 rounded-[8px] border border-[#E2E8F0] bg-white p-4 md:grid-cols-3">
            <FormField label="Incident" htmlFor="tm-inc">
              <Select
                id="tm-inc"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {incidents.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.incidentCode} — {i.title}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField
              label="As Of (Point in Time)"
              htmlFor="tm-asof"
              hint="Leave blank for current snapshot"
            >
              <Input
                id="tm-asof"
                type="datetime-local"
                value={asOfLocal}
                onChange={(e) => setAsOfLocal(e.target.value)}
              />
            </FormField>
            <div className="flex items-end">
              <Button variant="outline" size="md" onClick={() => setAsOfLocal('')}>
                Reset to now
              </Button>
            </div>
          </div>

          {tmQuery.isLoading ? (
            <LoadingState label="Reconstructing point-in-time timeline..." />
          ) : tmQuery.error ? (
            <ErrorState
              title="Unable to reconstruct timeline"
              description={
                tmQuery.error instanceof Error ? tmQuery.error.message : 'Request failed'
              }
            />
          ) : tmQuery.data ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#475569]">
                    {tmQuery.data.incident.incidentCode}
                  </span>
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {tmQuery.data.incident.title}
                  </span>
                  <SeverityBadge severity={tmQuery.data.incident.severity} />
                  <StatusBadge status={tmQuery.data.incident.currentStatus} />
                </div>
                <span className="font-mono text-xs text-[#64748B]">
                  Snapshot:{' '}
                  {new Date(tmQuery.data.asOf).toISOString().replace('T', ' ').slice(0, 19)} UTC
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {tmQuery.data.timeline.length === 0 ? (
                  <EmptyState
                    title="No records prior to selected timestamp"
                    description="Move the As Of timestamp forward to inspect subsequent events."
                  />
                ) : (
                  tmQuery.data.timeline.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-1 rounded-[8px] border border-[#E2E8F0] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={kindBadgeVariant(entry.kind)}>
                            {entry.kind.replace(/_/g, ' ')}
                          </Badge>
                          <span className="text-sm font-medium text-[#0F172A]">{entry.title}</span>
                        </div>
                        <span className="font-mono text-xs text-[#64748B]">
                          {new Date(entry.occurredAt).toISOString().replace('T', ' ').slice(0, 19)}{' '}
                          UTC
                        </span>
                      </div>
                      <p className="text-xs text-[#475569]">{entry.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
