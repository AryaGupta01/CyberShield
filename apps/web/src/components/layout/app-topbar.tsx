'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Calendar,
  ChevronDown,
  HelpCircle,
  LogOut,
  Menu,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { LiveIndicator } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import { findNavItemByPath } from './nav-config';

export interface AppTopbarProps {
  onOpenMobileMenu: () => void;
  onOpenSearch?: () => void;
  onOpenCopilot?: () => void;
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'CS';
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase() || 'CS';
}

export function AppTopbar({ onOpenMobileMenu, onOpenSearch, onOpenCopilot }: AppTopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const organizations = useAuthStore((s) => s.organizations);
  const setActiveOrganization = useAuthStore((s) => s.setActiveOrganization);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [timeRange, setTimeRange] = React.useState('24h');
  const [menuOpen, setMenuOpen] = React.useState(false);

  const matched = findNavItemByPath(pathname);
  const breadcrumbLabel = matched?.item.label ?? 'Workspace';

  async function handleOrgChange(orgId: string) {
    const nextOrg = organizations.find((o) => o.id === orgId) ?? null;
    if (!nextOrg) return;
    try {
      await apiClient.post('/auth/select-organization', { organizationId: orgId });
      setActiveOrganization(nextOrg);
    } catch {
      // keep current org on failure
    }
  }

  async function handleLogout() {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // clear local memory regardless
    } finally {
      clearSession();
      router.push('/login');
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 lg:px-6">
      {/* Left: mobile menu + org switcher + breadcrumb */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-[13px]">
          {organizations.length > 1 ? (
            <label className="relative inline-flex items-center">
              <span className="sr-only">Active organization</span>
              <select
                value={activeOrganization?.id ?? ''}
                onChange={(e) => void handleOrgChange(e.target.value)}
                className="appearance-none rounded-[6px] bg-transparent py-1 pl-1 pr-5 font-semibold text-[#0F172A] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1 h-3.5 w-3.5 text-[#64748B]"
                aria-hidden="true"
              />
            </label>
          ) : (
            <span className="truncate font-semibold text-[#0F172A]">
              {activeOrganization?.name ?? 'Select Workspace'}
            </span>
          )}
          <span className="hidden text-[#CBD5E1] sm:inline">/</span>
          <span className="hidden truncate font-medium text-[#475569] sm:inline">
            {breadcrumbLabel}
          </span>
        </div>
      </div>

      {/* Right: search, range, live, bell, copilot, help, profile */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-8 items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#64748B] hover:bg-[#F1F5F9] md:inline-flex"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Search anything</span>
          <kbd className="rounded border border-[#E2E8F0] bg-white px-1 py-0.5 font-mono text-[10px] text-[#64748B]">
            ⌘K
          </kbd>
        </button>

        <label className="hidden h-8 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2 text-xs text-[#475569] xl:inline-flex">
          <Calendar className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          <span className="sr-only">Global time range</span>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="bg-transparent text-xs font-medium text-[#475569] focus:outline-none"
          >
            <option value="1h">Last 1 hour</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </label>

        <LiveIndicator className="hidden px-1.5 sm:inline-flex" />

        <button
          type="button"
          aria-label="Notifications"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
        >
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenCopilot}
          className="hidden h-8 items-center gap-1.5 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#2563EB] hover:bg-[#DBEAFE] sm:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copilot</span>
        </button>

        <button
          type="button"
          aria-label="Help"
          className="hidden h-8 w-8 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] md:inline-flex"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <User className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
            <span>{getInitials(user?.fullName)}</span>
          </button>

          {menuOpen ? (
            <div className="absolute right-0 top-10 z-40 w-56 rounded-[8px] border border-[#E2E8F0] bg-white p-1.5">
              <div className="border-b border-[#E2E8F0] px-2.5 py-2">
                <div className="truncate text-xs font-semibold text-[#0F172A]">
                  {user?.fullName ?? 'Guest'}
                </div>
                <div className="truncate text-[11px] text-[#64748B]">
                  {user?.email ?? 'Not signed in'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="mt-1 flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs text-[#DC2626] hover:bg-[#FEF2F2]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
