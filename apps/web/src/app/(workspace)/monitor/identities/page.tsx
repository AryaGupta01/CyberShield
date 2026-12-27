'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface IdentityRow {
  id: string;
  fullName: string;
  email: string;
  roleKeys: string[];
  status: string;
  mfaEnabled: boolean;
}

export default function IdentitiesPage() {
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const q = useQuery({
    queryKey: ['identities', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<IdentityRow[]>('/intelligence/identities'),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view identity inventory."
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
  if (q.isLoading) return <LoadingState label="Loading identities..." />;
  if (q.error || !q.data)
    return (
      <ErrorState
        title="Unable to load identities"
        description={q.error instanceof Error ? q.error.message : 'Request failed'}
      />
    );

  const cols: DataTableColumn<IdentityRow>[] = [
    { key: 'name', header: 'Identity', className: 'font-medium', render: (r) => r.fullName },
    { key: 'email', header: 'Email', className: 'text-xs text-[#475569]', render: (r) => r.email },
    {
      key: 'roles',
      header: 'Roles',
      render: (r) =>
        r.roleKeys.map((k) => (
          <Badge key={k} variant="info">
            {k.replace(/_/g, ' ')}
          </Badge>
        )),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'mfa',
      header: 'MFA',
      render: (r) => (
        <Badge variant={r.mfaEnabled ? 'success' : 'warning'}>
          {r.mfaEnabled ? 'Enabled' : 'Not configured'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="MONITOR / IDENTITY"
        title="Identities"
        description="Live member identities, assigned roles, and MFA enrollment status."
      />
      <DataTable columns={cols} data={q.data} rowKey={(r) => r.id} />
    </div>
  );
}
