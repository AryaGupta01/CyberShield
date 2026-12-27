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

interface PlaybookRow {
  id: string;
  name: string;
  trigger: string;
  actionType: string;
  mode: string;
  runCount: number;
}

export default function PlaybooksPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [trigger, setTrigger] = React.useState('MANUAL');
  const [actionType, setActionType] = React.useState('NOTIFY');
  const [mode, setMode] = React.useState('DRY_RUN');
  const [msg, setMsg] = React.useState<string | null>(null);

  const q = useQuery({
    queryKey: ['playbooks', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<PlaybookRow[]>('/playbooks'),
  });
  const createM = useMutation({
    mutationFn: () =>
      apiClient.post('/playbooks', { name: name.trim(), trigger, actionType, mode }),
    onSuccess: () => {
      setOpen(false);
      setName('');
      void qc.invalidateQueries({ queryKey: ['playbooks'] });
    },
  });
  const runM = useMutation({
    mutationFn: (id: string) => apiClient.post<{ status: string }>(`/playbooks/${id}/run`),
    onSuccess: (res) => {
      setMsg(`Run recorded with status: ${res.status}`);
      void qc.invalidateQueries({ queryKey: ['playbooks'] });
    },
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to manage automation playbooks."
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

  const cols: DataTableColumn<PlaybookRow>[] = [
    { key: 'name', header: 'Playbook', className: 'font-medium', render: (r) => r.name },
    { key: 'trigger', header: 'Trigger', render: (r) => <Badge>{r.trigger}</Badge> },
    {
      key: 'action',
      header: 'Action',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.actionType,
    },
    {
      key: 'mode',
      header: 'Safety Mode',
      render: (r) => <Badge variant={r.mode === 'DRY_RUN' ? 'info' : 'warning'}>{r.mode}</Badge>,
    },
    { key: 'runs', header: 'Runs', className: 'font-mono text-xs', render: (r) => r.runCount },
    {
      key: 'run',
      header: 'Execute',
      render: (r) => (
        <Button variant="primary" size="sm" onClick={() => runM.mutate(r.id)}>
          {r.mode === 'DRY_RUN' ? 'Dry run' : 'Request run'}
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="RESPOND / SOAR"
        title="Playbooks"
        description="Safe automation playbooks. Default is DRY_RUN simulation; high-impact actions require human approval."
        actions={
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            Create playbook
          </Button>
        }
      />
      {msg ? (
        <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2 text-xs text-[#166534]">
          {msg}
        </div>
      ) : null}
      <DataTable
        columns={cols}
        data={q.data ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.error instanceof Error ? q.error.message : null}
        onRetry={() => void q.refetch()}
        emptyTitle="No playbooks created"
        emptyDescription="Create a dry-run or approval-gated playbook."
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Create Playbook"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createM.isPending}
              disabled={name.trim().length < 3}
              onClick={() => createM.mutate()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <FormField label="Name" htmlFor="pb-name" required>
            <Input
              id="pb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="High-severity alert triage"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Trigger" htmlFor="pb-trig">
              <Select id="pb-trig" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
                <option value="MANUAL">Manual</option>
                <option value="ALERT_CREATED">Alert Created</option>
                <option value="INCIDENT_CREATED">Incident Created</option>
              </Select>
            </FormField>
            <FormField label="Action" htmlFor="pb-act">
              <Select
                id="pb-act"
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
              >
                <option value="NOTIFY">Notify</option>
                <option value="CREATE_TICKET">Create Ticket</option>
                <option value="ENRICH_IOC">Enrich IOC</option>
                <option value="CONTAINMENT_APPROVAL">Containment Approval</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Safety Mode" htmlFor="pb-mode">
            <Select id="pb-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="DRY_RUN">Dry Run (Simulation)</option>
              <option value="APPROVAL_REQUIRED">Approval Required</option>
            </Select>
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
