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
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  revokedAt: string | null;
  createdAt: string;
}

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [revealedKey, setRevealedKey] = React.useState<string | null>(null);

  const keysQuery = useQuery({
    queryKey: ['api-keys', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<ApiKeyRow[]>('/api-keys'),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post<{ apiKey: string }>('/api-keys', { name: name.trim() }),
    onSuccess: (res) => {
      setCreateOpen(false);
      setName('');
      setRevealedKey(res.apiKey);
      void queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api-keys/${id}/revoke`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['api-keys'] }),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to manage organization API keys."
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

  const columns: DataTableColumn<ApiKeyRow>[] = [
    { key: 'name', header: 'Name', className: 'font-medium', render: (r) => r.name },
    {
      key: 'prefix',
      header: 'Prefix',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => `${r.prefix}…`,
    },
    {
      key: 'scopes',
      header: 'Scopes',
      render: (r) => r.scopes.map((s) => <Badge key={s}>{s}</Badge>),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.revokedAt ? 'REVOKED' : 'ACTIVE'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        !r.revokedAt ? (
          <Button variant="ghost" size="sm" onClick={() => revokeMutation.mutate(r.id)}>
            Revoke
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="ADMINISTRATION / CREDENTIALS"
        title="API Keys"
        description="Scoped programmatic credentials. Raw keys are displayed once; only SHA-256 hashes are persisted."
        actions={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Create API key
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={keysQuery.data ?? []}
        rowKey={(r) => r.id}
        loading={keysQuery.isLoading}
        error={keysQuery.error instanceof Error ? keysQuery.error.message : null}
        onRetry={() => void keysQuery.refetch()}
        emptyTitle="No API keys created"
        emptyDescription="Generate a scoped key for automated integrations."
      />

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create API Key"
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
              Create
            </Button>
          </>
        }
      >
        <FormField label="Key Name" htmlFor="ak-name" required>
          <Input
            id="ak-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ci-export-service"
          />
        </FormField>
      </Dialog>

      <Dialog
        open={Boolean(revealedKey)}
        onClose={() => setRevealedKey(null)}
        title="Copy Your New API Key"
        description="This secret will not be shown again."
        footer={
          <Button variant="primary" size="sm" onClick={() => setRevealedKey(null)}>
            Done
          </Button>
        }
      >
        <code className="block break-all rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs">
          {revealedKey}
        </code>
      </Dialog>
    </div>
  );
}
