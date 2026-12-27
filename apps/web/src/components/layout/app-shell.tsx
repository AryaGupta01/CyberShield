'use client';

import * as React from 'react';
import { AppSidebar } from './app-sidebar';
import { AppTopbar } from './app-topbar';
import { Button, Drawer, Input } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

export function AppShell({ children }: { children: React.ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [copilotOpen, setCopilotOpen] = React.useState(false);
  const [question, setQuestion] = React.useState('');
  const [answer, setAnswer] = React.useState<{ answer: string; note: string } | null>(null);
  const [asking, setAsking] = React.useState(false);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !question.trim()) return;
    setAsking(true);
    try {
      const res = await apiClient.post<{ answer: string; note: string }>(
        '/intelligence/assistant',
        { question: question.trim() },
      );
      setAnswer(res);
    } catch (err) {
      setAnswer({
        answer: err instanceof Error ? err.message : 'Unable to query workspace state.',
        note: 'Read-only grounded query error.',
      });
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC]">
      <div className="hidden lg:flex">
        <AppSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
      </div>

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex bg-[#0F172A]/40 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="h-full w-[240px] bg-white">
            <AppSidebar
              collapsed={false}
              onToggleCollapse={() => setMobileMenuOpen(false)}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AppTopbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCopilot={() => setCopilotOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>

      <Drawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        title="CyberShield Copilot"
        subtitle="Evidence-grounded read-only query assistant"
      >
        <div className="flex flex-col gap-4">
          <form onSubmit={handleAsk} className="flex flex-col gap-2">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Summarize current workspace security posture..."
              disabled={!accessToken}
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={asking}
              disabled={!accessToken || !question.trim()}
            >
              Run read-only query
            </Button>
          </form>
          {answer ? (
            <div className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#0F172A]">
              <p>{answer.answer}</p>
              <p className="mt-2 text-[11px] text-[#64748B]">{answer.note}</p>
            </div>
          ) : (
            <div className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
              Ask a question to retrieve a live, read-only tenant snapshot directly from MongoDB. No
              autonomous actions are executed and logs are treated as untrusted data.
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
