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
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface EvidenceRow {
  id: string;
  evidenceCode: string;
  title: string;
  source: string;
  sha256Digest: string;
  sizeBytes: number;
  legalHold: boolean;
  collectedAt: string;
}

export default function EvidenceVaultPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [source, setSource] = React.useState('');
  const [content, setContent] = React.useState('');

  const query = useQuery({
    queryKey: ['evidence', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<EvidenceRow[]>('/evidence'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/evidence', { title: title.trim(), source: source.trim(), content }),
    onSuccess: () => {
      setCreateOpen(false);
      setTitle('');
      setSource('');
      setContent('');
      void queryClient.invalidateQueries({ queryKey: ['evidence'] });
    },
  });

  const toggleHoldMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/evidence/${id}/hold`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['evidence'] }),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to access the Evidence Vault."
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

  const columns: DataTableColumn<EvidenceRow>[] = [
    {
      key: 'code',
      header: 'ID',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.evidenceCode,
    },
    { key: 'title', header: 'Title', className: 'font-medium', render: (r) => r.title },
    {
      key: 'source',
      header: 'Source',
      className: 'text-xs text-[#475569]',
      render: (r) => r.source,
    },
    {
      key: 'digest',
      header: 'SHA-256 Digest',
      className: 'font-mono text-[11px] text-[#475569]',
      render: (r) => `${r.sha256Digest.slice(0, 16)}…`,
    },
    {
      key: 'hold',
      header: 'Legal Hold',
      render: (r) => (
        <Badge variant={r.legalHold ? 'warning' : 'muted'}>
          {r.legalHold ? 'Held' : 'Standard'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button variant="outline" size="sm" onClick={() => toggleHoldMutation.mutate(r.id)}>
          {r.legalHold ? 'Release hold' : 'Place hold'}
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="RESPOND / FORENSICS"
        title="Evidence Vault"
        description="Collected investigation artifacts with server-computed SHA-256 digests and legal hold controls."
        actions={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Add evidence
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
        emptyTitle="No evidence collected"
        emptyDescription="Capture an artifact to compute its SHA-256 digest and record chain of custody."
      />
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Collect Evidence Artifact"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createMutation.isPending}
              disabled={!title || !source || !content}
              onClick={() => createMutation.mutate()}
            >
              Store artifact
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <FormField label="Title" htmlFor="ev-title" required>
            <Input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <FormField label="Source" htmlFor="ev-source" required>
            <Input
              id="ev-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="host-auth-log"
            />
          </FormField>
          <FormField label="Artifact Payload" htmlFor="ev-content" required>
            <textarea
              id="ev-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-[6px] border border-[#E2E8F0] p-2 font-mono text-xs"
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
