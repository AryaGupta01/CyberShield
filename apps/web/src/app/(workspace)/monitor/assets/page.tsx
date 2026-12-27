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
  FormField,
  Input,
  PageHeader,
  Select,
  SeverityBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface AssetRow {
  id: string;
  hostname: string;
  ipAddress: string;
  type: string;
  environment: string;
  criticality: Severity;
  owner: string;
}

export default function AssetsPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [open, setOpen] = React.useState(false);
  const [hostname, setHostname] = React.useState('');
  const [ipAddress, setIpAddress] = React.useState('');
  const [type, setType] = React.useState('SERVER');
  const [environment, setEnvironment] = React.useState('PROD');
  const [criticality, setCriticality] = React.useState<Severity>('HIGH');
  const [owner, setOwner] = React.useState('');

  const q = useQuery({
    queryKey: ['assets', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<AssetRow[]>('/assets'),
  });
  const createM = useMutation({
    mutationFn: () =>
      apiClient.post('/assets', {
        hostname: hostname.trim(),
        ipAddress: ipAddress.trim(),
        type,
        environment,
        criticality,
        owner,
      }),
    onSuccess: () => {
      setOpen(false);
      setHostname('');
      setIpAddress('');
      void qc.invalidateQueries({ queryKey: ['assets'] });
    },
  });
  const delM = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/assets/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['assets'] }),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view authorized assets."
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

  const cols: DataTableColumn<AssetRow>[] = [
    {
      key: 'host',
      header: 'Hostname',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.hostname,
    },
    {
      key: 'ip',
      header: 'IP Address',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.ipAddress || '—',
    },
    { key: 'type', header: 'Type', render: (r) => <Badge>{r.type}</Badge> },
    { key: 'env', header: 'Env', render: (r) => <Badge variant="info">{r.environment}</Badge> },
    {
      key: 'crit',
      header: 'Criticality',
      render: (r) => <SeverityBadge severity={r.criticality} />,
    },
    {
      key: 'owner',
      header: 'Owner',
      className: 'text-xs text-[#475569]',
      render: (r) => r.owner || '—',
    },
    {
      key: 'actions',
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
        eyebrow="MONITOR / INVENTORY"
        title="Assets"
        description="Authorized hosts, workloads, services, and business criticality."
        actions={
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            Add asset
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
        emptyTitle="No assets registered"
        emptyDescription="Add your servers, containers, or cloud services."
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add Asset"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createM.isPending}
              disabled={hostname.trim().length < 2}
              onClick={() => createM.mutate()}
            >
              Save asset
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <FormField label="Hostname" htmlFor="a-host" required>
            <Input
              id="a-host"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              placeholder="prod-api-01.internal"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="IP Address" htmlFor="a-ip">
              <Input
                id="a-ip"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="10.0.1.15"
              />
            </FormField>
            <FormField label="Owner" htmlFor="a-owner">
              <Input id="a-owner" value={owner} onChange={(e) => setOwner(e.target.value)} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <FormField label="Type" htmlFor="a-type">
              <Select id="a-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="SERVER">Server</option>
                <option value="WORKSTATION">Workstation</option>
                <option value="CONTAINER">Container</option>
                <option value="CLOUD_SERVICE">Cloud</option>
                <option value="NETWORK_DEVICE">Network</option>
              </Select>
            </FormField>
            <FormField label="Env" htmlFor="a-env">
              <Select
                id="a-env"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              >
                <option value="PROD">PROD</option>
                <option value="STAGING">STAGING</option>
                <option value="DEV">DEV</option>
              </Select>
            </FormField>
            <FormField label="Criticality" htmlFor="a-crit">
              <Select
                id="a-crit"
                value={criticality}
                onChange={(e) => setCriticality(e.target.value as Severity)}
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </Select>
            </FormField>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
