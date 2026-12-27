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
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IocRow {
  id: string;
  type: 'IP' | 'DOMAIN' | 'URL' | 'HASH';
  value: string;
  confidence: number;
  source: string;
  notes: string;
}

export default function IocManagementPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [type, setType] = React.useState<'IP' | 'DOMAIN' | 'URL' | 'HASH'>('IP');
  const [value, setValue] = React.useState('');
  const [confidence, setConfidence] = React.useState('80');
  const [source, setSource] = React.useState('manual');

  const query = useQuery({
    queryKey: ['iocs', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<IocRow[]>('/iocs'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/iocs', {
        type,
        value: value.trim(),
        confidence: Number(confidence) || 70,
        source,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setValue('');
      void queryClient.invalidateQueries({ queryKey: ['iocs'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/iocs/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['iocs'] }),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to manage threat indicators (IOCs)."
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

  const columns: DataTableColumn<IocRow>[] = [
    { key: 'type', header: 'Type', render: (r) => <Badge variant="info">{r.type}</Badge> },
    {
      key: 'value',
      header: 'Indicator Value',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.value,
    },
    {
      key: 'confidence',
      header: 'Confidence',
      className: 'font-mono text-xs',
      render: (r) => `${r.confidence}%`,
    },
    {
      key: 'source',
      header: 'Source',
      className: 'text-xs text-[#475569]',
      render: (r) => r.source,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(r.id)}>
          Delete
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="INTELLIGENCE / IOC REGISTRY"
        title="IOC Management"
        description="Manage tenant-scoped Indicators of Compromise (IP, Domain, URL, Hash)."
        actions={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Add IOC
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={query.data ?? []}
        rowKey={(r) => r.id}
        loading={query.isLoading}
        error={query.error instanceof Error ? query.error.message : null}
        onRetry={() => void query.refetch()}
        emptyTitle="No indicators recorded"
        emptyDescription="Add suspicious IPs, domains, URLs, or file hashes to track sightings."
      />
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Indicator of Compromise"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createMutation.isPending}
              disabled={value.trim().length < 2}
              onClick={() => createMutation.mutate()}
            >
              Save IOC
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Type" htmlFor="ioc-type">
              <Select
                id="ioc-type"
                value={type}
                onChange={(e) => setType(e.target.value as IocRow['type'])}
              >
                <option value="IP">IP</option>
                <option value="DOMAIN">Domain</option>
                <option value="URL">URL</option>
                <option value="HASH">Hash</option>
              </Select>
            </FormField>
            <FormField label="Confidence (%)" htmlFor="ioc-conf">
              <Input
                id="ioc-conf"
                type="number"
                min={0}
                max={100}
                value={confidence}
                onChange={(e) => setConfidence(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Value" htmlFor="ioc-val" required>
            <Input
              id="ioc-val"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="198.51.100.42"
            />
          </FormField>
          <FormField label="Source" htmlFor="ioc-src">
            <Input id="ioc-src" value={source} onChange={(e) => setSource(e.target.value)} />
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
