'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, ErrorState, FormField, Input } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Login screen matched to Figma node 2:7503 ("Account workspace" — 456px card,
 * ACCOUNT ACCESS eyebrow, inline Show/Hide password toggle, left-aligned 34px CTA,
 * stacked blue help links). No fake SSO: clicking "Use SSO" displays honest status.
 */
export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [ssoNotice, setSsoNotice] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSsoNotice(false);
    setLoading(true);
    try {
      const data = await apiClient.post<{
        accessToken: string;
        csrfToken: string;
        user: {
          id: string;
          email: string;
          fullName: string;
          status: string;
          isPlatformAdmin: boolean;
        };
      }>('/auth/login', { email, password });

      setSession({
        accessToken: data.accessToken,
        csrfToken: data.csrfToken,
        user: data.user,
      });

      try {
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
          accessToken: data.accessToken,
          csrfToken: data.csrfToken,
          user: data.user,
          activeOrganization: me.activeOrganization,
          organizations: me.organizations,
        });
      } catch {
        // continue to overview where auth state handles fallback
      }

      router.push('/overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AccountAccessShell>
      <div className="w-full max-w-[456px] rounded-[8px] border border-[#E2E8F0] bg-white p-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
            ACCOUNT ACCESS
          </p>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#0F172A]">
            Login
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Sign in securely to your organization.
          </p>

          {error ? (
            <div className="mt-4">
              <ErrorState title="Authentication failed" description={error} />
            </div>
          ) : null}

          {ssoNotice ? (
            <div
              role="status"
              className="mt-4 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1D4ED8]"
            >
              Enterprise SAML/OIDC SSO is not configured in this environment. Use your work email
              and password to sign in.
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
            <FormField label="Work email" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@company.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-[38px]"
                required
              />
            </FormField>

            <FormField label="Password" htmlFor="password" required>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-[38px] pr-14"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </FormField>

            <div className="pt-1">
              <Button type="submit" variant="primary" size="md" loading={loading}>
                Sign in
              </Button>
            </div>
          </form>

          <div className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-[#2563EB]">
            <Link
              href="/sso"
              className="w-fit hover:text-[#1D4ED8] hover:underline"
            >
              Use SSO
            </Link>
            <Link
              href="/forgot-password"
              className="w-fit hover:text-[#1D4ED8] hover:underline"
            >
              Forgot password
            </Link>
            <Link
              href="/register"
              className="w-fit hover:text-[#1D4ED8] hover:underline"
            >
              Create an account
            </Link>
          </div>
      </div>
    </AccountAccessShell>
  );
}
