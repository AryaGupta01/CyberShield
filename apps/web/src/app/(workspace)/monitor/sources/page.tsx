'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Dialog,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface SourceRow {
  id: string;
  name: string;
  type: string;
  status: string;
  keyPrefix: string;
  lastHeartbeatAt: string | null;
  eventsIngestedCount: number;
}

export default function DataSourcesPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [type, setType] = React.useState('HTTP_JSON');
  const [description, setDescription] = React.useState('');
  const [oneTimeKey, setOneTimeKey] = React.useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<SourceRow | null>(null);

  const sourcesQuery = useQuery({
    queryKey: ['sources', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<SourceRow[]>('/sources'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ apiKey: string }>('/sources', { name: name.trim(), type, description }),
    onSuccess: (res) => {
      setCreateOpen(false);
      setName('');
      setDescription('');
      setOneTimeKey(res.apiKey);
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });

  const rotateMutation = useMutation({
    mutationFn: (id: string) => apiClient.post<{ apiKey: string }>(`/sources/${id}/rotate-key`),
    onSuccess: (res) => {
      setOneTimeKey(res.apiKey);
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/sources/${id}/revoke`),
    onSuccess: () => {
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to manage telemetry sources and ingestion keys."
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

  const columns: DataTableColumn<SourceRow>[] = [
    { key: 'name', header: 'Source Name', className: 'font-medium', render: (r) => r.name },
    { key: 'type', header: 'Type', render: (r) => <Badge>{r.type}</Badge> },
    {
      key: 'keyPrefix',
      header: 'Key Prefix',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => `${r.keyPrefix}…`,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'events',
      header: 'Events',
      className: 'font-mono text-xs',
      render: (r) => r.eventsIngestedCount,
    },
    {
      key: 'heartbeat',
      header: 'Last Heartbeat',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) =>
        r.lastHeartbeatAt
          ? new Date(r.lastHeartbeatAt).toISOString().slice(0, 19).replace('T', ' ')
          : 'Never',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        can(PERMISSIONS.SOURCES_MANAGE) ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => rotateMutation.mutate(r.id)}>
              Rotate key
            </Button>
            {r.status === 'ACTIVE' ? (
              <Button variant="ghost" size="sm" onClick={() => setRevokeTarget(r)}>
                Revoke
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="MONITOR / INGESTION"
        title="Data Sources"
        description="Connect telemetry sources using scoped SHA-256 hashed ingestion keys (POST /api/v1/events/ingest with x-api-key)."
        actions={
          can(PERMISSIONS.SOURCES_CREATE) ? (
            <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
              Add source
            </Button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        data={sourcesQuery.data ?? []}
        rowKey={(r) => r.id}
        loading={sourcesQuery.isLoading}
        error={sourcesQuery.error instanceof Error ? sourcesQuery.error.message : null}
        onRetry={() => void sourcesQuery.refetch()}
        emptyTitle="No data sources connected"
        emptyDescription="Add your first HTTP JSON, Fluent Bit, or Nginx source to start ingesting events."
      />

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Telemetry Source"
        description="A one-time API key will be generated; only its SHA-256 hash is stored."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createMutation.isPending}
              disabled={name.trim().length < 2}
              onClick={() => createMutation.mutate()}
            >
              Create source
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <FormField label="Source Name" htmlFor="ds-name" required>
            <Input
              id="ds-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="prod-nginx-edge"
            />
          </FormField>
          <FormField label="Source Type" htmlFor="ds-type">
            <Select id="ds-type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="HTTP_JSON">HTTP JSON</option>
              <option value="NODE_SDK">Node SDK</option>
              <option value="LINUX_FLUENT_BIT">Linux (Fluent Bit)</option>
              <option value="NGINX">Nginx</option>
              <option value="SYSLOG_TLS">Syslog over TLS</option>
              <option value="CLOUD_AUDIT">Cloud Audit</option>
            </Select>
          </FormField>
          <FormField label="Description" htmlFor="ds-desc">
            <Input
              id="ds-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(oneTimeKey)}
        onClose={() => setOneTimeKey(null)}
        title="One-Time Source API Key"
        description="Copy and store this credential securely. It will not be shown again."
        footer={
          <Button variant="primary" size="sm" onClick={() => setOneTimeKey(null)}>
            Done
          </Button>
        }
      >
        <code className="block break-all rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs text-[#0F172A]">
          {oneTimeKey}
        </code>
      </Dialog>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeTarget && revokeMutation.mutate(revokeTarget.id)}
        title={`Revoke ${revokeTarget?.name ?? 'source'}?`}
        description="Revoked keys fail ingestion immediately."
        confirmLabel="Revoke key"
        danger
        loading={revokeMutation.isPending}
      />
    </div>
  );
}
