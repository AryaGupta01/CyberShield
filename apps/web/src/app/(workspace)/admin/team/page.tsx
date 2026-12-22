'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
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
import { DEFAULT_ROLES, PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface MemberRow {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string;
  roleKeys: string[];
  status: string;
}

const ORG_ROLES = DEFAULT_ROLES.filter((r) => r.scope === 'ORGANIZATION');

export default function TeamPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState('security_analyst');
  const [inviteResult, setInviteResult] = React.useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<MemberRow[]>(`/organizations/${activeOrganization!.id}/members`),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/organizations/${activeOrganization!.id}/invitations`, {
        email: inviteEmail.trim(),
        roleKey: inviteRole,
      }),
    onSuccess: () => {
      setInviteResult(`Invitation created for ${inviteEmail.trim()}.`);
      setInviteEmail('');
      setInviteOpen(false);
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view and invite team members."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const columns: DataTableColumn<MemberRow>[] = [
    { key: 'fullName', header: 'Name', className: 'font-medium', render: (r) => r.fullName },
    { key: 'email', header: 'Email', className: 'text-[#475569]', render: (r) => r.email },
    {
      key: 'roles',
      header: 'Roles',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.roleKeys.map((role) => (
            <Badge key={role} variant="info">
              {role.replace(/_/g, ' ')}
            </Badge>
          ))}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="ADMINISTRATION / ACCESS"
        title="Team Management"
        description={`Members and active role assignments in ${activeOrganization.name}`}
        actions={
          can(PERMISSIONS.MEMBERS_INVITE) ? (
            <Button variant="primary" size="md" onClick={() => setInviteOpen(true)}>
              Invite member
            </Button>
          ) : null
        }
      />

      {inviteResult ? (
        <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534]">
          {inviteResult}
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={membersQuery.data ?? []}
        rowKey={(r) => r.membershipId}
        loading={membersQuery.isLoading}
        error={membersQuery.error instanceof Error ? membersQuery.error.message : null}
        onRetry={() => void membersQuery.refetch()}
        emptyTitle="No members found"
        emptyDescription="Invite analysts, responders, and auditors to collaborate."
      />

      <Dialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        description="Invitations create a hashed single-use token valid for 7 days."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={inviteMutation.isPending}
              disabled={!inviteEmail.includes('@')}
              onClick={() => inviteMutation.mutate()}
            >
              Send invitation
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <FormField label="Work Email" htmlFor="inv-email" required>
            <Input
              id="inv-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
          </FormField>
          <FormField label="Role" htmlFor="inv-role" required>
            <Select
              id="inv-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
            >
              {ORG_ROLES.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </Dialog>
    </div>
  );
}
