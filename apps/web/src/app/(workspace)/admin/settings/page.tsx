'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface OrganizationDetail {
  id: string;
  name: string;
  slug: string;
  status: string;
  dataRegion: 'us-east' | 'eu-west' | 'ap-south';
  retentionDays: number;
  storageMode: string;
}

export default function OrganizationSettingsPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const orgQuery = useQuery({
    queryKey: ['organization', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () =>
      apiClient.get<OrganizationDetail>(`/organizations/${activeOrganization!.id}`),
  });

  const [name, setName] = React.useState('');
  const [dataRegion, setDataRegion] = React.useState<'us-east' | 'eu-west' | 'ap-south'>('us-east');
  const [retentionDays, setRetentionDays] = React.useState('90');
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (orgQuery.data) {
      setName(orgQuery.data.name);
      setDataRegion(orgQuery.data.dataRegion);
      setRetentionDays(String(orgQuery.data.retentionDays));
    }
  }, [orgQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<OrganizationDetail>(`/organizations/${activeOrganization!.id}`, {
        name: name.trim(),
        dataRegion,
        retentionDays: Number(retentionDays) || 90,
      }),
    onSuccess: () => {
      setSavedMsg('Organization settings saved and audited.');
      void queryClient.invalidateQueries({ queryKey: ['organization', activeOrganization?.id] });
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to manage organization settings."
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

  if (orgQuery.isLoading) return <LoadingState label="Loading organization settings..." />;
  if (orgQuery.error) {
    return (
      <ErrorState
        title="Unable to load settings"
        description={orgQuery.error instanceof Error ? orgQuery.error.message : 'Request failed'}
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <PageHeader
        eyebrow="ADMINISTRATION / WORKSPACE"
        title="Organization Settings"
        description="Configure tenant identity, residency region, and default data retention policy."
        actions={<Badge variant="info">{orgQuery.data?.storageMode ?? 'SHARED'} storage</Badge>}
      />

      {savedMsg ? (
        <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534]">
          {savedMsg}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 rounded-[8px] border border-[#E2E8F0] bg-white p-6">
        <FormField label="Organization Name" htmlFor="org-name" required>
          <Input
            id="org-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!can(PERMISSIONS.ORGANIZATION_UPDATE)}
          />
        </FormField>
        <FormField label="Slug" htmlFor="org-slug" hint="Immutable tenant identifier">
          <Input id="org-slug" value={orgQuery.data?.slug ?? ''} disabled />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Data Region" htmlFor="org-region">
            <Select
              id="org-region"
              value={dataRegion}
              onChange={(e) =>
                setDataRegion(e.target.value as 'us-east' | 'eu-west' | 'ap-south')
              }
              disabled={!can(PERMISSIONS.ORGANIZATION_UPDATE)}
            >
              <option value="us-east">US East</option>
              <option value="eu-west">EU West</option>
              <option value="ap-south">AP South</option>
            </Select>
          </FormField>
          <FormField label="Retention (days)" htmlFor="org-retention">
            <Input
              id="org-retention"
              type="number"
              min={7}
              max={2555}
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
              disabled={!can(PERMISSIONS.ORGANIZATION_UPDATE)}
            />
          </FormField>
        </div>

        {can(PERMISSIONS.ORGANIZATION_UPDATE) ? (
          <div className="flex justify-end pt-2">
            <Button
              variant="primary"
              size="md"
              loading={updateMutation.isPending}
              onClick={() => {
                setSavedMsg(null);
                updateMutation.mutate();
              }}
            >
              Save changes
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
