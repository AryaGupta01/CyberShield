'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge, Button, ErrorState, FormField, Input } from '@cybershield/ui';
import { AccountAccessShell } from '@/components/layout/account-access-shell';
import { webEnv } from '@/lib/env';
import { apiClient } from '@/services/api';

/**
 * Registration screen matched to Figma node 2:7525 ("Registration" — 456px card,
 * ACCOUNT ACCESS eyebrow, Full name, Work email, Password with inline Show/Hide,
 * left-aligned 34px Create account button, and stacked account help links).
 */
export default function RegisterPage() {
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiClient.post('/auth/register', {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
          Registration
        </h1>
        <p className="mt-2 text-sm text-[#475569]">Create your analyst account with a work email</p>

        {success ? (
          <div className="mt-5 flex flex-col gap-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
            <Badge variant="success" className="w-fit">
              Account created
            </Badge>
            <p className="text-xs text-[#166534]">
              Check your email inbox
              {webEnv.isDev
                ? ' (or local Mailpit UI on port 8025)'
                : ' (and spam folder)'}{' '}
              to verify your address before signing in.
            </p>
            <Link
              href="/login"
              className="w-fit text-xs font-medium text-[#2563EB] hover:underline"
            >
              Proceed to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
            {error ? <ErrorState title="Registration error" description={error} /> : null}

            <FormField label="Full name" htmlFor="fullName" required>
              <Input
                id="fullName"
                placeholder="Maya Rivera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-[38px]"
                required
              />
            </FormField>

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
                  autoComplete="new-password"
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
                Create account
              </Button>
            </div>
          </form>
        )}

        <div className="mt-4 flex flex-col gap-1.5 text-[13px]">
          <span className="text-[#64748B]">At least 12 characters</span>
          <Link
            href="/login"
            className="w-fit font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
          >
            Already have an account?
          </Link>
        </div>
      </div>
    </AccountAccessShell>
  );
}
