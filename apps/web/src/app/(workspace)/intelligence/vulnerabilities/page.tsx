'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  Dialog,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  SeverityBadge,
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface VulnRow {
  id: string;
  cveId: string;
  title: string;
  severity: Severity;
  assetHostname: string;
  cvssScore: number;
  status: string;
}

export default function VulnerabilitiesPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const [open, setOpen] = React.useState(false);
  const [cveId, setCveId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [severity, setSeverity] = React.useState<Severity>('HIGH');
  const [cvssScore, setCvssScore] = React.useState('7.5');
  const [assetHostname, setAssetHostname] = React.useState('');

  const q = useQuery({
    queryKey: ['vulnerabilities', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<VulnRow[]>('/vulnerabilities'),
  });
  const createM = useMutation({
    mutationFn: () =>
      apiClient.post('/vulnerabilities', {
        cveId: cveId.trim(),
        title: title.trim(),
        severity,
        cvssScore: Number(cvssScore) || 7.0,
        assetHostname,
      }),
    onSuccess: () => {
      setOpen(false);
      setCveId('');
      setTitle('');
      void qc.invalidateQueries({ queryKey: ['vulnerabilities'] });
    },
  });
  const patchM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch(`/vulnerabilities/${id}`, { status }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vulnerabilities'] }),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to track authorized vulnerability findings."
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

  const cols: DataTableColumn<VulnRow>[] = [
    {
      key: 'cve',
      header: 'CVE ID',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.cveId,
    },
    { key: 'title', header: 'Finding', className: 'font-medium', render: (r) => r.title },
    {
      key: 'asset',
      header: 'Asset',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.assetHostname || '—',
    },
    {
      key: 'cvss',
      header: 'CVSS',
      className: 'font-mono text-xs',
      render: (r) => r.cvssScore.toFixed(1),
    },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'act',
      header: 'Update',
      render: (r) =>
        r.status === 'OPEN' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => patchM.mutate({ id: r.id, status: 'MITIGATED' })}
          >
            Mark mitigated
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="INTELLIGENCE / EXPOSURE"
        title="Vulnerabilities"
        description="Imported authorized scanner findings and CVE remediation tracking."
        actions={
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            Add finding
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
        emptyTitle="No vulnerabilities recorded"
        emptyDescription="Import authorized CVE findings to track remediation."
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add Vulnerability Finding"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createM.isPending}
              disabled={!cveId || !title}
              onClick={() => createM.mutate()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="CVE ID" htmlFor="v-cve" required>
              <Input
                id="v-cve"
                value={cveId}
                onChange={(e) => setCveId(e.target.value)}
                placeholder="CVE-2025-12345"
              />
            </FormField>
            <FormField label="CVSS Score" htmlFor="v-cvss">
              <Input
                id="v-cvss"
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={cvssScore}
                onChange={(e) => setCvssScore(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Title" htmlFor="v-title" required>
            <Input id="v-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Severity" htmlFor="v-sev">
              <Select
                id="v-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </Select>
            </FormField>
            <FormField label="Asset Hostname" htmlFor="v-asset">
              <Input
                id="v-asset"
                value={assetHostname}
                onChange={(e) => setAssetHostname(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
