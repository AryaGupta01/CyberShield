import * as React from 'react';
import Link from 'next/link';
import { CyberShieldLogo } from '@/components/shared/cybershield-logo';

export interface AccountAccessShellProps {
  children: React.ReactNode;
}

/**
 * Shared Account Access shell matching Figma nodes 2:7526 (Access header 64px),
 * 2:7530 (Account workspace), and 2:7553 (Access footer 61px).
 */
export function AccountAccessShell({ children }: AccountAccessShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-6">
        <div className="flex items-center gap-3">
          <Link href="/login" className="inline-flex items-center">
            <CyberShieldLogo variant="lockup" size={30} subtitle="" />
          </Link>
          <span className="text-xs font-medium tracking-wider text-[#64748B]">
            / &nbsp;ACCOUNT ACCESS
          </span>
        </div>
        <Link
          href="/dev/components"
          className="text-xs font-medium text-[#475569] hover:text-[#0F172A]"
        >
          Help &amp; documentation
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>

      <footer className="flex h-[61px] shrink-0 items-center justify-center border-t border-[#E2E8F0] bg-white px-4 text-center text-xs text-[#64748B]">
        Collect. Detect. Investigate. Protect. &nbsp;·&nbsp; Security Intelligence Platform
      </footer>
    </div>
  );
}
