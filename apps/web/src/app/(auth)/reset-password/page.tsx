'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Badge, Button, ErrorState, FormField, Input, LoadingState } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';
import { apiClient } from '@/services/api';

/**
 * Reset password screen matched to Figma node 2:7601 ("Account workspace" —
 * 456px card inside AccountAccessShell, New password + Confirm new password with
 * inline Show/Hide toggles, left-aligned 34px "Update password" button).
 */
function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', { token, newPassword });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[456px] rounded-[8px] border border-[#E2E8F0] bg-white p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
        ACCOUNT ACCESS
      </p>
      <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#0F172A]">
        Reset password
      </h1>
      <p className="mt-2 text-sm text-[#475569]">Choose a new password for your account.</p>

      {!token ? (
        <div className="mt-5">
          <ErrorState
            title="Missing reset token"
            description="Use the password reset link sent to your email."
            action={
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Request new link
              </Link>
            }
          />
        </div>
      ) : done ? (
        <div className="mt-5 flex flex-col gap-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
          <Badge variant="success" className="w-fit">
            Password updated
          </Badge>
          <p className="text-xs text-[#166534]">
            Your password has been reset successfully. Please sign in with your new credentials.
          </p>
          <Link href="/login" className="w-fit text-xs font-medium text-[#2563EB] hover:underline">
            Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
          {error ? <ErrorState title="Reset failed" description={error} /> : null}
          <FormField label="New password" htmlFor="newPassword" required>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-[38px] pr-14"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
              >
                {showNew ? 'Hide' : 'Show'}
              </button>
            </div>
          </FormField>

          <FormField label="Confirm new password" htmlFor="confirmPassword" required>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-[38px] pr-14"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
              >
                {showConfirm ? 'Hide' : 'Show'}
              </button>
            </div>
          </FormField>

          <div className="pt-1">
            <Button type="submit" variant="primary" size="md" loading={loading}>
              Update password
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 text-[13px] text-[#64748B]">
        All existing sessions will be signed out
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AccountAccessShell>
      <Suspense fallback={<LoadingState label="Loading..." />}>
        <ResetPasswordForm />
      </Suspense>
    </AccountAccessShell>
  );
}
