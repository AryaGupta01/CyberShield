'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, ErrorState, FormField, Input, PageHeader, Select } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

export default function OnboardingPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const user = useAuthStore((s) => s.user);
  const csrfToken = useAuthStore((s) => s.csrfToken);

  const [name, setName] = React.useState('');
  const [dataRegion, setDataRegion] = React.useState<'us-east' | 'eu-west' | 'ap-south'>('us-east');
  const [retentionDays, setRetentionDays] = React.useState('90');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  if (!accessToken || !user) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <p className="text-sm text-[#475569]">Sign in to create a new organization workspace.</p>
        <Link
          href="/login"
          className="mt-4 inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const created = await apiClient.post<{ id: string }>('/organizations', {
        name: name.trim(),
        dataRegion,
        retentionDays: Number(retentionDays) || 90,
      });
      await apiClient.post('/auth/select-organization', { organizationId: created.id });
      const me = await apiClient.get<{
        activeOrganization: {
          id: string;
          name: string;
          slug: string;
          status: string;
          roleKeys: string[];
          permissions: string[];
        } | null;
        organizations: Array<{
          id: string;
          name: string;
          slug: string;
          status: string;
          roleKeys: string[];
          permissions: string[];
        }>;
      }>('/auth/me');

      setSession({
        accessToken: accessToken!,
        csrfToken,
        user: user!,
        activeOrganization: me.activeOrganization,
        organizations: me.organizations,
      });
      router.push('/respond/incidents');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create organization');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <PageHeader
        eyebrow="ONBOARDING / WORKSPACE SETUP"
        title="Create Organization Workspace"
        description="Provision an isolated tenant boundary for your security operations team."
      />
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-[8px] border border-[#E2E8F0] bg-white p-6"
      >
        {error ? <ErrorState title="Creation failed" description={error} /> : null}
        <FormField label="Organization Name" htmlFor="onb-name" required>
          <Input
            id="onb-name"
            placeholder="Acme Security Operations"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Data Region" htmlFor="onb-region">
            <Select
              id="onb-region"
              value={dataRegion}
              onChange={(e) =>
                setDataRegion(e.target.value as 'us-east' | 'eu-west' | 'ap-south')
              }
            >
              <option value="us-east">US East</option>
              <option value="eu-west">EU West</option>
              <option value="ap-south">AP South</option>
            </Select>
          </FormField>
          <FormField label="Retention (days)" htmlFor="onb-retention">
            <Input
              id="onb-retention"
              type="number"
              min={7}
              max={2555}
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
            />
          </FormField>
        </div>
        <Button type="submit" loading={loading} className="w-full">
          Create Workspace
        </Button>
      </form>
    </div>
  );
}
