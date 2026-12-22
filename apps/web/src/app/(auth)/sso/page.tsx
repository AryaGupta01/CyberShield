'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button, FormField, Input } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';

/**
 * SSO login UI matched to Figma node 2:7647 ("Account workspace" — 456px card
 * inside AccountAccessShell).
 *
 * SECURITY RULE (AGENTS.md): Never implement fake SSO. SAML/OIDC identity provider
 * configuration is not enabled in this environment, so submission is blocked honestly.
 */
export default function SsoLoginPage() {
  const [domain, setDomain] = React.useState('');

  return (
    <AccountAccessShell>
      <div className="w-full max-w-[456px] rounded-[8px] border border-[#E2E8F0] bg-white p-6">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
          ACCOUNT ACCESS
        </p>
        <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#0F172A]">
          SSO login
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          Continue with your organization&apos;s identity provider.
        </p>

        <div
          role="status"
          className="mt-4 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1D4ED8]"
        >
          Enterprise SAML/OIDC SSO is not configured in this environment. Use your work email and
          password to sign in.
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
          className="mt-5 flex flex-col gap-3.5"
        >
          <FormField label="Organization domain" htmlFor="sso-domain" required>
            <Input
              id="sso-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="company.example"
              className="h-[38px]"
              disabled
            />
          </FormField>

          <div className="pt-1">
            <Button type="submit" variant="primary" size="md" disabled>
              Continue with SSO
            </Button>
          </div>
        </form>

        <div className="mt-4 text-[13px] font-medium text-[#2563EB]">
          <Link href="/login" className="w-fit hover:text-[#1D4ED8] hover:underline">
            Use email and password
          </Link>
        </div>
      </div>
    </AccountAccessShell>
  );
}
