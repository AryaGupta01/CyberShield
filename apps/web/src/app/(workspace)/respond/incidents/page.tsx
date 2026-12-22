'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  FilterDropdown,
  FormField,
  Input,
  PageHeader,
  Pagination,
  Select,
  SeverityBadge,
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IncidentItem {
  id: string;
  incidentCode: string;
  title: string;
  description: string;
  severity: Severity;
  status: string;
  ownerName: string | null;
  slaDueAt: string | null;
  updatedAt: string;
  createdAt: string;
}

interface IncidentsPayload {
  items: IncidentItem[];
  summary: { openCount: number };
}

function formatSla(slaDueAt: string | null, status: string): string {
  if (status === 'CLOSED' || status === 'RECOVERED') return 'SLA met';
  if (!slaDueAt) return '—';
  const diffMs = new Date(slaDueAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Breached';
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${minutes} remaining`;
}

function formatUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'TRIAGE', label: 'Triage' },
  { value: 'INVESTIGATING', label: 'Investigating' },
  { value: 'CONTAINED', label: 'Contained' },
  { value: 'ERADICATED', label: 'Eradicated' },
  { value: 'RECOVERED', label: 'Recovered' },
  { value: 'CLOSED', label: 'Closed' },
] as const;

const SEVERITY_OPTIONS = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
  { value: 'INFO', label: 'Info' },
] as const;

export default function IncidentsPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [viewMode, setViewMode] = React.useState<'table' | 'board'>('table');
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [severityFilter, setSeverityFilter] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<IncidentItem | null>(null);

  const [newTitle, setNewTitle] = React.useState('');
  const [newDesc, setNewDesc] = React.useState('');
  const [newSeverity, setNewSeverity] = React.useState<Severity>('HIGH');
  const [newSlaHours, setNewSlaHours] = React.useState('24');

  const queryString = React.useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    if (severityFilter) params.set('severity', severityFilter);
    return params.toString();
  }, [page, search, statusFilter, severityFilter]);

  const incidentsQuery = useQuery({
    queryKey: ['incidents', activeOrganization?.id, queryString],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.getWithMeta<IncidentsPayload>(`/incidents?${queryString}`),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<IncidentItem>('/incidents', {
        title: newTitle.trim(),
        description: newDesc.trim(),
        severity: newSeverity,
        slaHours: Number(newSlaHours) || 24,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewSeverity('HIGH');
      setNewSlaHours('24');
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch<IncidentItem>(`/incidents/${id}`, { status }),
    onSuccess: (updated) => {
      setSelected(updated);
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in and select an organization workspace to manage live incidents."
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

  const items = incidentsQuery.data?.data.items ?? [];
  const openCount = incidentsQuery.data?.data.summary.openCount ?? 0;
  const pagination = incidentsQuery.data?.meta.pagination;

  const columns: DataTableColumn<IncidentItem>[] = [
    {
      key: 'incidentCode',
      header: 'Incident ID',
      className: 'min-w-[104px] font-mono text-xs text-[#475569]',
      render: (row) => row.incidentCode,
    },
    {
      key: 'title',
      header: 'Title',
      className: 'w-full font-medium',
      render: (row) => (
        <span className="text-[#2563EB] hover:underline">{row.title}</span>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      className: 'min-w-[96px]',
      render: (row) => <SeverityBadge severity={row.severity} />,
    },
    {
      key: 'status',
      header: 'Status',
      className: 'min-w-[120px]',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'owner',
      header: 'Owner',
      className: 'min-w-[130px] text-[#475569]',
      render: (row) => row.ownerName ?? 'Unassigned',
    },
    {
      key: 'sla',
      header: 'SLA',
      className: 'min-w-[128px] font-mono text-xs text-[#475569]',
      render: (row) => formatSla(row.slaDueAt, row.status),
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      className: 'min-w-[96px] font-mono text-xs text-[#64748B]',
      render: (row) => formatUtc(row.updatedAt),
    },
  ];

  const boardColumns = ['OPEN', 'TRIAGE', 'INVESTIGATING', 'CONTAINED', 'CLOSED'] as const;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      {/* Header matching Figma 2:3939 */}
      <PageHeader
        eyebrow="RESPOND / CASE MANAGEMENT"
        title="Incidents"
        description={`${openCount} open incidents · real-time tenant-isolated case queue`}
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => setViewMode((m) => (m === 'table' ? 'board' : 'table'))}
            >
              {viewMode === 'table' ? 'Board view' : 'Table view'}
            </Button>
            {can(PERMISSIONS.INCIDENTS_CREATE) ? (
              <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
                Create incident
              </Button>
            ) : null}
          </>
        }
      />

      {/* Filter Toolbar matching Figma 2:5996 (32px controls) */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search incidents"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="h-8 w-56 text-xs"
        />
        <FilterDropdown
          label="Status"
          value={statusFilter}
          options={STATUS_OPTIONS}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
        />
        <FilterDropdown
          label="Severity"
          value={severityFilter}
          options={SEVERITY_OPTIONS}
          onChange={(val) => {
            setSeverityFilter(val);
            setPage(1);
          }}
        />
        {(search || statusFilter || severityFilter) ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatusFilter('');
              setSeverityFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {/* Table View vs Board View */}
      {viewMode === 'table' ? (
        <DataTable
          columns={columns}
          data={items}
          rowKey={(row) => row.id}
          loading={incidentsQuery.isLoading}
          error={incidentsQuery.error instanceof Error ? incidentsQuery.error.message : null}
          onRetry={() => void incidentsQuery.refetch()}
          onRowClick={(row) => setSelected(row)}
          emptyTitle="No incidents found"
          emptyDescription="Create an incident to begin tracking security response in this organization."
          footer={
            pagination ? (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                pageSize={pagination.limit}
                itemLabel="incidents"
                onPageChange={setPage}
              />
            ) : null
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          {boardColumns.map((colStatus) => {
            const colItems = items.filter((item) => item.status === colStatus);
            return (
              <div
                key={colStatus}
                className="flex flex-col gap-2 rounded-[8px] border border-[#E2E8F0] bg-[#F1F5F9]/60 p-3"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                  <span>{colStatus}</span>
                  <span className="font-mono">{colItems.length}</span>
                </div>
                {colItems.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#64748B]">Empty</p>
                ) : (
                  colItems.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelected(card)}
                      className="flex flex-col gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white p-3 text-left hover:border-[#2563EB]"
                    >
                      <span className="font-mono text-[11px] text-[#64748B]">
                        {card.incidentCode}
                      </span>
                      <span className="text-xs font-medium text-[#0F172A]">{card.title}</span>
                      <SeverityBadge severity={card.severity} className="w-fit" />
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Incident Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Incident"
        description="Open a new case in the active organization queue. Recorded in audit logs."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createMutation.isPending}
              disabled={newTitle.trim().length < 3}
              onClick={() => createMutation.mutate()}
            >
              Create incident
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <FormField label="Incident Title" htmlFor="inc-title" required>
            <Input
              id="inc-title"
              placeholder="Privileged account credential replay"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Severity" htmlFor="inc-severity">
              <Select
                id="inc-severity"
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as Severity)}
              >
                {SEVERITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="SLA Target (hours)" htmlFor="inc-sla">
              <Input
                id="inc-sla"
                type="number"
                min={1}
                max={720}
                value={newSlaHours}
                onChange={(e) => setNewSlaHours(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="inc-desc">
            <textarea
              id="inc-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-[6px] border border-[#E2E8F0] bg-white p-2.5 text-sm text-[#0F172A] focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20"
            />
          </FormField>
        </div>
      </Dialog>

      {/* Incident Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.incidentCode} · ${selected.title}` : ''}
        subtitle={selected ? `Owner: ${selected.ownerName ?? 'Unassigned'}` : undefined}
      >
        {selected ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={selected.severity} />
              <StatusBadge status={selected.status} />
            </div>
            <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
              {selected.description || 'No description provided.'}
            </div>
            {can(PERMISSIONS.INCIDENTS_MANAGE) ? (
              <FormField label="Transition Status" htmlFor="inc-status-update">
                <Select
                  id="inc-status-update"
                  value={selected.status}
                  disabled={updateStatusMutation.isPending}
                  onChange={(e) =>
                    updateStatusMutation.mutate({ id: selected.id, status: e.target.value })
                  }
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
