'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@cybershield/ui';
import { CyberShieldLogo, CyberShieldMark } from '@/components/shared/cybershield-logo';
import { NAV_SECTIONS } from './nav-config';
import { webEnv } from '@/lib/env';

export interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
}

export function AppSidebar({ collapsed, onToggleCollapse, onNavigate }: AppSidebarProps) {
  const pathname = usePathname();
  const [openSections, setOpenSections] = React.useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const section of NAV_SECTIONS) {
      const hasActive = section.items.some(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
      );
      initial[section.id] =
        hasActive ||
        section.id === 'workspace' ||
        section.id === 'monitor' ||
        section.id === 'detect' ||
        section.id === 'respond';
    }
    return initial;
  });

  function toggleSection(id: string) {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-150',
        collapsed ? 'w-[64px]' : 'w-[240px]',
      )}
    >
      {/* Brand header (64px matching Figma 2:3596) */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-3">
        <Link href="/overview" className="min-w-0" onClick={onNavigate}>
          {collapsed ? (
            <CyberShieldMark size={32} />
          ) : (
            <CyberShieldLogo variant="lockup" size={32} />
          )}
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden rounded-[6px] p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Scrollable grouped navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        <div className="flex flex-col gap-3">
          {NAV_SECTIONS.map((section) => {
            const isOpen = collapsed || Boolean(openSections[section.id]);
            return (
              <div key={section.id} className="flex flex-col gap-0.5">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={isOpen}
                    className="flex items-center justify-between rounded-[4px] px-2 py-1 text-[10px] font-semibold tracking-wider text-[#64748B] hover:text-[#0F172A]"
                  >
                    <span>{section.label}</span>
                    {isOpen ? (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                ) : null}

                {isOpen
                  ? section.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onNavigate}
                          title={collapsed ? item.label : undefined}
                          className={cn(
                            'flex h-7 items-center gap-2.5 rounded-[6px] px-2 text-[12.5px] font-medium transition-colors',
                            active
                              ? 'bg-[#EFF6FF] text-[#2563EB]'
                              : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]',
                            collapsed && 'justify-center px-0',
                          )}
                        >
                          <Icon className="h-[14px] w-[14px] shrink-0" aria-hidden="true" />
                          {!collapsed ? <span className="truncate">{item.label}</span> : null}
                        </Link>
                      );
                    })
                  : null}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Environment footer (42px matching Figma 2:3596) */}
      <div className="flex h-[42px] shrink-0 items-center gap-2 border-t border-[#E2E8F0] px-3 text-[12px] text-[#475569]">
        <ShieldCheck className="h-[14px] w-[14px] shrink-0 text-[#16A34A]" aria-hidden="true" />
        {!collapsed ? (
          <span className="truncate font-medium">
            {webEnv.appEnv === 'production' ? 'Production workspace' : `${webEnv.appEnv} workspace`}
          </span>
        ) : null}
      </div>
    </aside>
  );
}
