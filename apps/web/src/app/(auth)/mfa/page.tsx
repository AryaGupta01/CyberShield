'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button, FormField, Input } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';

/**
 * Two-factor authentication UI matched to Figma node 2:7627 ("Account workspace" —
 * 456px card inside AccountAccessShell).
 *
 * SECURITY RULE (AGENTS.md): Never implement fake MFA. Backend TOTP verification
 * is not enabled yet, so submission is intentionally blocked with an honest notice.
 */
export default function TwoFactorAuthPage() {
  const [useRecovery, setUseRecovery] = React.useState(false);
  const [code, setCode] = React.useState('');

  return (
    <AccountAccessShell>
      <div className="w-full max-w-[456px] rounded-[8px] border border-[#E2E8F0] bg-white p-6">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
          ACCOUNT ACCESS
        </p>
        <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#0F172A]">
          Two-factor authentication
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          {useRecovery
            ? 'Enter a single-use recovery code for your account.'
            : 'Use a code from your authenticator app.'}
        </p>

        <div
          role="status"
          className="mt-4 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#A16207]"
        >
          TOTP MFA enrollment and backend verification are not yet enabled in this environment.
          Fake verification codes are never accepted.
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
          className="mt-5 flex flex-col gap-3.5"
        >
          <FormField
            label={useRecovery ? 'Recovery code' : 'Authentication code'}
            htmlFor="mfa-code"
            required
          >
            <Input
              id="mfa-code"
              inputMode={useRecovery ? 'text' : 'numeric'}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={useRecovery ? 'XXXX-XXXX-XXXX' : '000000'}
              className="h-[38px] font-mono tracking-widest"
              disabled
            />
          </FormField>

          <div className="pt-1">
            <Button type="submit" variant="primary" size="md" disabled>
              Verify and sign in
            </Button>
          </div>
        </form>

        <div className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <button
            type="button"
            onClick={() => setUseRecovery((prev) => !prev)}
            className="w-fit text-left hover:text-[#1D4ED8] hover:underline"
          >
            {useRecovery ? 'Use authenticator app code' : 'Use a recovery code'}
          </button>
          <Link href="/login" className="w-fit hover:text-[#1D4ED8] hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </AccountAccessShell>
  );
}
