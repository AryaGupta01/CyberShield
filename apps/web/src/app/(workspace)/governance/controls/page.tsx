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
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface ControlRow {
  id: string;
  framework: string;
  controlCode: string;
  title: string;
  owner: string;
  status: string;
}

export default function SecurityControlsPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [open, setOpen] = React.useState(false);
  const [framework, setFramework] = React.useState('ISO_27001');
  const [controlCode, setControlCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [owner, setOwner] = React.useState('');

  const q = useQuery({
    queryKey: ['controls', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<ControlRow[]>('/controls'),
  });
  const createM = useMutation({
    mutationFn: () =>
      apiClient.post('/controls', {
        framework,
        controlCode: controlCode.trim(),
        title: title.trim(),
        owner,
      }),
    onSuccess: () => {
      setOpen(false);
      setControlCode('');
      setTitle('');
      void qc.invalidateQueries({ queryKey: ['controls'] });
    },
  });
  const patchM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch(`/controls/${id}`, { status }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['controls'] }),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to track governance controls."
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

  const cols: DataTableColumn<ControlRow>[] = [
    {
      key: 'fw',
      header: 'Framework',
      render: (r) => <Badge variant="info">{r.framework.replace(/_/g, ' ')}</Badge>,
    },
    {
      key: 'code',
      header: 'Code',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.controlCode,
    },
    { key: 'title', header: 'Control Title', className: 'font-medium', render: (r) => r.title },
    {
      key: 'owner',
      header: 'Owner',
      className: 'text-xs text-[#475569]',
      render: (r) => r.owner || '—',
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'act',
      header: 'Update',
      render: (r) =>
        r.status !== 'IMPLEMENTED' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => patchM.mutate({ id: r.id, status: 'IMPLEMENTED' })}
          >
            Mark implemented
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="GOVERNANCE / COMPLIANCE"
        title="Security Controls"
        description="Internal tracking for ISO 27001, SOC 2, and NIST CSF controls (does not constitute automatic certification)."
        actions={
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            Add control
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
        emptyTitle="No controls mapped"
        emptyDescription="Map your organization's first compliance control."
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add Compliance Control"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createM.isPending}
              disabled={!controlCode || !title}
              onClick={() => createM.mutate()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Framework" htmlFor="c-fw">
              <Select id="c-fw" value={framework} onChange={(e) => setFramework(e.target.value)}>
                <option value="ISO_27001">ISO 27001</option>
                <option value="SOC_2">SOC 2</option>
                <option value="NIST_CSF">NIST CSF</option>
              </Select>
            </FormField>
            <FormField label="Control Code" htmlFor="c-code" required>
              <Input
                id="c-code"
                value={controlCode}
                onChange={(e) => setControlCode(e.target.value)}
                placeholder="A.12.4.1"
              />
            </FormField>
          </div>
          <FormField label="Title" htmlFor="c-title" required>
            <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <FormField label="Owner" htmlFor="c-owner">
            <Input id="c-owner" value={owner} onChange={(e) => setOwner(e.target.value)} />
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
