'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Badge, Button, ErrorState, FormField, Input, LoadingState } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';
import { apiClient } from '@/services/api';

/**
 * Email verification screen matched to Figma node 2:7560 ("Account workspace" —
 * 456px card inside AccountAccessShell). Auto-verifies when `?token=` is present
 * in the email link, and supports manual token entry against real `/auth/verify-email`.
 */
function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get('token') ?? '';
  const [token, setToken] = React.useState(urlToken);
  const [state, setState] = React.useState<'idle' | 'loading' | 'success' | 'error'>(
    urlToken ? 'loading' : 'idle',
  );
  const [error, setError] = React.useState<string>('');

  const verifyToken = React.useCallback(async (value: string) => {
    setError('');
    setState('loading');
    try {
      await apiClient.post('/auth/verify-email', { token: value.trim() });
      setState('success');
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Verification token is invalid or expired.');
    }
  }, []);

  React.useEffect(() => {
    if (urlToken) {
      void verifyToken(urlToken);
    }
  }, [urlToken, verifyToken]);

  return (
    <div className="w-full max-w-[456px] rounded-[8px] border border-[#E2E8F0] bg-white p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
        ACCOUNT ACCESS
      </p>
      <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#0F172A]">
        Email verification
      </h1>
      <p className="mt-2 text-sm text-[#475569]">
        Enter the verification token sent to your work email address.
      </p>

      {state === 'success' ? (
        <div className="mt-5 flex flex-col gap-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
          <Badge variant="success" className="w-fit">Email verified</Badge>
          <p className="text-xs text-[#166534]">
            Your email address has been verified. You can now sign in to your workspace.
          </p>
          <Link
            href="/login"
            className="w-fit text-xs font-medium text-[#2563EB] hover:underline"
          >
            Proceed to sign in
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verifyToken(token);
          }}
          className="mt-5 flex flex-col gap-3.5"
        >
          {state === 'error' ? (
            <ErrorState title="Verification failed" description={error} />
          ) : null}

          <FormField label="Verification token" htmlFor="verify-token" required>
            <Input
              id="verify-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste single-use token from email"
              className="h-[38px] font-mono text-xs"
              required
            />
          </FormField>

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={state === 'loading'}
              disabled={token.trim().length < 16}
            >
              Verify email
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 flex flex-col gap-1.5 text-[13px]">
        <span className="text-[#64748B]">Single-use verification links expire in 24 hours</span>
        <Link
          href="/login"
          className="w-fit font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AccountAccessShell>
      <Suspense fallback={<LoadingState label="Loading verification..." />}>
        <VerifyEmailContent />
      </Suspense>
    </AccountAccessShell>
  );
}
