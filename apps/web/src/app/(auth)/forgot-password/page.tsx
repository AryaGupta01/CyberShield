'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge, Button, ErrorState, FormField, Input } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';
import { webEnv } from '@/lib/env';
import { apiClient } from '@/services/api';

/**
 * Forgot password screen matched to Figma node 2:7576 ("Forgot password" —
 * 456px card inside AccountAccessShell, ACCOUNT ACCESS eyebrow, 38px input,
 * left-aligned 34px "Send reset link" CTA, "Back to sign in" link).
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: email.trim() });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request');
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
          Forgot password
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          Get a secure reset link sent to your work email
        </p>

        {submitted ? (
          <div className="mt-5 flex flex-col gap-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
            <Badge variant="success" className="w-fit">
              Instructions sent
            </Badge>
            <p className="text-xs text-[#166534]">
              If an account matches <strong>{email}</strong>, password reset instructions have been
              sent
              {webEnv.isDev
                ? ' (check Mailpit on port 8025 locally).'
                : '. Check your inbox and spam folder.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
            {error ? <ErrorState title="Request failed" description={error} /> : null}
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
            <div className="pt-1">
              <Button type="submit" variant="primary" size="md" loading={loading}>
                Send reset link
              </Button>
            </div>
          </form>
        )}

        <div className="mt-4 text-[13px] font-medium text-[#2563EB]">
          <Link href="/login" className="w-fit hover:text-[#1D4ED8] hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </AccountAccessShell>
  );
}
