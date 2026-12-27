'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface ApprovalRow {
  id: string;
  title: string;
  actionType: string;
  targetScope: string;
  reason: string;
  status: string;
  requestedBy: string;
  decidedBy: string | null;
}

export default function ApprovalCenterPage() {
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const org = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const q = useQuery({
    queryKey: ['approvals', org?.id],
    enabled: Boolean(token && org?.id),
    queryFn: () => apiClient.get<ApprovalRow[]>('/approvals'),
  });
  const decideM = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'DENIED' }) =>
      apiClient.post(`/approvals/${id}/decision`, { decision }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['approvals'] }),
  });

  if (!token || !org)
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to review response approvals."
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

  const cols: DataTableColumn<ApprovalRow>[] = [
    { key: 'title', header: 'Request', className: 'font-medium', render: (r) => r.title },
    {
      key: 'action',
      header: 'Action',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.actionType,
    },
    {
      key: 'scope',
      header: 'Target Scope',
      className: 'text-xs text-[#475569]',
      render: (r) => r.targetScope,
    },
    {
      key: 'by',
      header: 'Requested By',
      className: 'text-xs text-[#475569]',
      render: (r) => r.requestedBy,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'act',
      header: 'Decision',
      render: (r) =>
        r.status === 'PENDING' && can(PERMISSIONS.AUTOMATION_APPROVE) ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => decideM.mutate({ id: r.id, decision: 'APPROVED' })}
            >
              Approve
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => decideM.mutate({ id: r.id, decision: 'DENIED' })}
            >
              Deny
            </Button>
          </div>
        ) : (
          <span className="text-xs text-[#64748B]">{r.decidedBy ?? '—'}</span>
        ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="RESPOND / GOVERNANCE"
        title="Approval Center"
        description="Human-in-the-loop approval gate for high-impact response actions."
      />
      <DataTable
        columns={cols}
        data={q.data ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.error instanceof Error ? q.error.message : null}
        onRetry={() => void q.refetch()}
        emptyTitle="No approval requests"
        emptyDescription="Requests from approval-gated playbooks appear here."
      />
    </div>
  );
}
