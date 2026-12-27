'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  DataTable,
  Drawer,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  Select,
  SeverityBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface RuleSummary {
  id: string;
  ruleCode: string;
  name: string;
  severity: Severity;
  status: string;
  conditionField: string;
  conditionOperator: 'EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'EXISTS';
  conditionValue: string;
  version: number;
}

interface ReplaySampleMatch {
  eventId: string;
  action: string;
  severity: Severity;
  sourceIp: string | null;
  eventTime: string;
  matchedBy: 'BASELINE' | 'CANDIDATE' | 'BOTH';
}

interface ReplayRunRow {
  id: string;
  runCode: string;
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  ruleVersion: number;
  baselineCondition: { conditionField: string; conditionOperator: string; conditionValue: string };
  candidateCondition: {
    conditionField: string;
    conditionOperator: string;
    conditionValue: string;
  } | null;
  windowHours: number;
  eventsScanned: number;
  baselineMatches: number;
  candidateMatches: number | null;
  deltaMatches: number | null;
  latencyMs: number;
  sampleMatches: ReplaySampleMatch[];
  sandboxIsolated: boolean;
  executedBy: string;
  executedAt: string;
}

export default function DetectionReplayLabPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [selectedRuleId, setSelectedRuleId] = React.useState('');
  const [compareMode, setCompareMode] = React.useState(false);
  const [candField, setCandField] = React.useState('action');
  const [candOp, setCandOp] = React.useState<'EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'EXISTS'>(
    'CONTAINS',
  );
  const [candVal, setCandVal] = React.useState('');
  const [windowHours, setWindowHours] = React.useState('168');
  const [sampleLimit, setSampleLimit] = React.useState('200');
  const [lastResult, setLastResult] = React.useState<ReplayRunRow | null>(null);
  const [detailRun, setDetailRun] = React.useState<ReplayRunRow | null>(null);

  const rulesQuery = useQuery({
    queryKey: ['rules', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<RuleSummary[]>('/rules'),
  });

  const runsQuery = useQuery({
    queryKey: ['replay-runs', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<ReplayRunRow[]>('/replay-lab/runs'),
  });

  React.useEffect(() => {
    if (!selectedRuleId && rulesQuery.data && rulesQuery.data.length > 0) {
      const first = rulesQuery.data[0]!;
      setSelectedRuleId(first.id);
      setCandField(first.conditionField);
      setCandOp(first.conditionOperator);
      setCandVal(first.conditionValue);
    }
  }, [selectedRuleId, rulesQuery.data]);

  const replayMutation = useMutation({
    mutationFn: () =>
      apiClient.post<ReplayRunRow>('/replay-lab/runs', {
        ruleId: selectedRuleId,
        windowHours: Number(windowHours) || 168,
        sampleLimit: Number(sampleLimit) || 200,
        candidateCondition:
          compareMode && candVal.trim()
            ? {
                conditionField: candField,
                conditionOperator: candOp,
                conditionValue: candVal.trim(),
              }
            : undefined,
      }),
    onSuccess: (run) => {
      setLastResult(run);
      void queryClient.invalidateQueries({ queryKey: ['replay-runs'] });
      void queryClient.invalidateQueries({ queryKey: ['debt-radar'] });
    },
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to replay detection rules against historical telemetry."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const columns: DataTableColumn<ReplayRunRow>[] = [
    {
      key: 'code',
      header: 'Run ID',
      className: 'min-w-[96px] font-mono text-xs text-[#475569]',
      render: (r) => r.runCode,
    },
    {
      key: 'rule',
      header: 'Rule',
      className: 'font-medium',
      render: (r) => `${r.ruleCode} · ${r.ruleName}`,
    },
    {
      key: 'scanned',
      header: 'Scanned',
      className: 'font-mono text-xs',
      render: (r) => r.eventsScanned,
    },
    {
      key: 'base',
      header: 'Baseline',
      className: 'font-mono text-xs',
      render: (r) => r.baselineMatches,
    },
    {
      key: 'cand',
      header: 'Candidate',
      className: 'font-mono text-xs',
      render: (r) => r.candidateMatches ?? '—',
    },
    {
      key: 'delta',
      header: 'Delta',
      render: (r) =>
        r.deltaMatches === null ? (
          <span className="text-xs text-[#64748B]">—</span>
        ) : (
          <Badge
            variant={r.deltaMatches === 0 ? 'muted' : r.deltaMatches > 0 ? 'warning' : 'success'}
          >
            {r.deltaMatches > 0 ? `+${r.deltaMatches}` : String(r.deltaMatches)}
          </Badge>
        ),
    },
    {
      key: 'latency',
      header: 'Latency',
      className: 'font-mono text-xs text-[#64748B]',
      render: (r) => `${r.latencyMs} ms`,
    },
    {
      key: 'mode',
      header: 'Mode',
      render: () => <Badge variant="info">Sandbox</Badge>,
    },
  ];

  const rules = rulesQuery.data ?? [];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow="DETECT / LAB"
        title="Detection Replay Lab"
        description="Replay historical tenant events in an isolated sandbox to compare rule versions without creating live alerts or notifications."
        actions={
          <Link
            href="/detect/debt-radar"
            className="inline-flex h-[34px] items-center rounded-[6px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Debt Radar
          </Link>
        }
      />

      {/* Sandbox Configuration Card */}
      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Run Sandbox Replay</h2>
            <p className="text-xs text-[#64748B]">
              Evaluates real stored events from MongoDB. Zero live alerts or external notifications
              are dispatched.
            </p>
          </div>
          <Badge variant="info">Isolated Sandbox</Badge>
        </div>

        {replayMutation.error ? (
          <div className="mb-4">
            <ErrorState
              title="Replay failed"
              description={
                replayMutation.error instanceof Error
                  ? replayMutation.error.message
                  : 'Request failed'
              }
            />
          </div>
        ) : null}

        {rules.length === 0 && !rulesQuery.isLoading ? (
          <EmptyState
            title="No detection rules available"
            description="Create a detection rule first to test it inside the Replay Lab."
            action={
              <Link
                href="/detect/rules"
                className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white"
              >
                Go to Detection Rules
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 md:grid-cols-3">
              <FormField label="Baseline Rule" htmlFor="rpl-rule" required>
                <Select
                  id="rpl-rule"
                  value={selectedRuleId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedRuleId(id);
                    const found = rules.find((r) => r.id === id);
                    if (found) {
                      setCandField(found.conditionField);
                      setCandOp(found.conditionOperator);
                      setCandVal(found.conditionValue);
                    }
                  }}
                >
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.ruleCode} — {r.name} (v{r.version})
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Lookback Window (hours)" htmlFor="rpl-win">
                <Input
                  id="rpl-win"
                  type="number"
                  min={1}
                  max={720}
                  value={windowHours}
                  onChange={(e) => setWindowHours(e.target.value)}
                />
              </FormField>
              <FormField label="Max Events to Scan" htmlFor="rpl-lim">
                <Input
                  id="rpl-lim"
                  type="number"
                  min={10}
                  max={500}
                  value={sampleLimit}
                  onChange={(e) => setSampleLimit(e.target.value)}
                />
              </FormField>
            </div>

            <label className="inline-flex w-fit items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={compareMode}
                onChange={(e) => setCompareMode(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
              />
              Compare against candidate condition (A/B rule diff)
            </label>

            {compareMode ? (
              <div className="grid gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 md:grid-cols-3">
                <FormField label="Candidate Field" htmlFor="rpl-cf">
                  <Select
                    id="rpl-cf"
                    value={candField}
                    onChange={(e) => setCandField(e.target.value)}
                  >
                    <option value="action">action</option>
                    <option value="category">category</option>
                    <option value="outcome">outcome</option>
                    <option value="severity">severity</option>
                    <option value="message">message</option>
                    <option value="sourceIp">sourceIp</option>
                  </Select>
                </FormField>
                <FormField label="Candidate Operator" htmlFor="rpl-co">
                  <Select
                    id="rpl-co"
                    value={candOp}
                    onChange={(e) => setCandOp(e.target.value as typeof candOp)}
                  >
                    <option value="CONTAINS">CONTAINS</option>
                    <option value="EQUALS">EQUALS</option>
                    <option value="EXISTS">EXISTS</option>
                    <option value="GREATER_THAN">GREATER_THAN</option>
                  </Select>
                </FormField>
                <FormField label="Candidate Value" htmlFor="rpl-cv" required>
                  <Input id="rpl-cv" value={candVal} onChange={(e) => setCandVal(e.target.value)} />
                </FormField>
              </div>
            ) : null}

            {can(PERMISSIONS.RULES_CREATE) ? (
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="md"
                  loading={replayMutation.isPending}
                  disabled={!selectedRuleId}
                  onClick={() => replayMutation.mutate()}
                >
                  Run sandbox replay
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Latest Replay Comparison Summary */}
      {lastResult ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Events Scanned</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {lastResult.eventsScanned}
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Baseline Matches</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {lastResult.baselineMatches}
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Candidate Matches</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#2563EB]">
              {lastResult.candidateMatches ?? '—'}
            </div>
          </div>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#64748B]">Scan Latency</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {lastResult.latencyMs} ms
            </div>
          </div>
        </section>
      ) : null}

      {/* History Table */}
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-[#0F172A]">Replay Run History</h2>
        <DataTable
          columns={columns}
          data={runsQuery.data ?? []}
          rowKey={(r) => r.id}
          loading={runsQuery.isLoading}
          error={runsQuery.error instanceof Error ? runsQuery.error.message : null}
          onRetry={() => void runsQuery.refetch()}
          onRowClick={(r) => setDetailRun(r)}
          emptyTitle="No replay runs yet"
          emptyDescription="Execute a sandbox replay above to compare alert volume before publishing rules."
        />
      </div>

      {/* Matched Event Sample Drawer */}
      <Drawer
        open={Boolean(detailRun)}
        onClose={() => setDetailRun(null)}
        title={detailRun ? `${detailRun.runCode} · ${detailRun.ruleCode}` : ''}
        subtitle={
          detailRun ? `${detailRun.eventsScanned} scanned · ${detailRun.latencyMs} ms` : undefined
        }
      >
        {detailRun ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="font-semibold text-[#0F172A]">Baseline condition</div>
              <div className="mt-1 font-mono text-[#475569]">
                {detailRun.baselineCondition.conditionField}{' '}
                {detailRun.baselineCondition.conditionOperator} &quot;
                {detailRun.baselineCondition.conditionValue}&quot;
              </div>
              {detailRun.candidateCondition ? (
                <>
                  <div className="mt-3 font-semibold text-[#0F172A]">Candidate condition</div>
                  <div className="mt-1 font-mono text-[#2563EB]">
                    {detailRun.candidateCondition.conditionField}{' '}
                    {detailRun.candidateCondition.conditionOperator} &quot;
                    {detailRun.candidateCondition.conditionValue}&quot;
                  </div>
                </>
              ) : null}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#0F172A]">
                Matched Event Samples ({detailRun.sampleMatches.length})
              </h3>
              {detailRun.sampleMatches.length === 0 ? (
                <p className="mt-2 text-xs text-[#64748B]">No events matched in this window.</p>
              ) : (
                <div className="mt-2 flex flex-col gap-2">
                  {detailRun.sampleMatches.map((m) => (
                    <div
                      key={m.eventId}
                      className="flex flex-col gap-1 rounded-[6px] border border-[#E2E8F0] bg-white p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-[#0F172A]">{m.action}</span>
                        <Badge variant={m.matchedBy === 'BOTH' ? 'info' : 'warning'}>
                          {m.matchedBy}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                        <SeverityBadge severity={m.severity} />
                        <span className="font-mono">{m.sourceIp ?? '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
