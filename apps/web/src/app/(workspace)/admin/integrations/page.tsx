'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IntegrationRow {
  id: string;
  name: string;
  type: string;
  endpointUrl: string;
  status: string;
}

export default function IntegrationsPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [type, setType] = React.useState('WEBHOOK');
  const [endpointUrl, setEndpointUrl] = React.useState('');
  const [errMsg, setErrMsg] = React.useState<string | null>(null);

  const q = useQuery({
    queryKey: ['integrations', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<IntegrationRow[]>('/integrations'),
  });
  const createM = useMutation({
    mutationFn: () =>
      apiClient.post('/integrations', { name: name.trim(), type, endpointUrl: endpointUrl.trim() }),
    onSuccess: () => {
      setOpen(false);
      setName('');
      setEndpointUrl('');
      setErrMsg(null);
      void qc.invalidateQueries({ queryKey: ['integrations'] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Validation failed'),
  });
  const delM = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/integrations/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['integrations'] }),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to configure integrations."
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

  const cols: DataTableColumn<IntegrationRow>[] = [
    { key: 'name', header: 'Name', className: 'font-medium', render: (r) => r.name },
    { key: 'type', header: 'Type', render: (r) => <Badge>{r.type}</Badge> },
    {
      key: 'url',
      header: 'Endpoint',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.endpointUrl,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'act',
      header: 'Actions',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => delM.mutate(r.id)}>
          Delete
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="ADMINISTRATION / CONNECTORS"
        title="Integrations"
        description="Outbound webhook & notification connectors protected by SSRF network guards."
        actions={
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            Add integration
          </Button>
        }
      />
      <DataTable
        columns={cols}
        data={q.data ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.error instanceof Error ? q.error.message : null}
        onRetry={() => void q.refetch()}
        emptyTitle="No integrations configured"
        emptyDescription="Connect Slack, Teams, Jira, or a signed public webhook."
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add Integration"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createM.isPending}
              disabled={!name || !endpointUrl}
              onClick={() => createM.mutate()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {errMsg ? <ErrorState title="Blocked or invalid" description={errMsg} /> : null}
          <FormField label="Name" htmlFor="i-name" required>
            <Input
              id="i-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="SOC Slack Alerts"
            />
          </FormField>
          <FormField label="Type" htmlFor="i-type">
            <Select id="i-type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="WEBHOOK">Webhook</option>
              <option value="SLACK">Slack</option>
              <option value="TEAMS">Teams</option>
              <option value="JIRA">Jira</option>
              <option value="EMAIL">Email</option>
            </Select>
          </FormField>
          <FormField
            label="Endpoint URL"
            htmlFor="i-url"
            hint="Private/local IPs are blocked by SSRF guard."
            required
          >
            <Input
              id="i-url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
