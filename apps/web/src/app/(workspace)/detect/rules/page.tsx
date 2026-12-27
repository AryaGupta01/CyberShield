'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  Dialog,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  SeverityBadge,
  StatusBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { PERMISSIONS } from '@cybershield/permissions';
import { usePermissions } from '@/components/providers/app-providers';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

interface RuleRow {
  id: string;
  ruleCode: string;
  name: string;
  severity: Severity;
  status: string;
  conditionField: string;
  conditionOperator: string;
  conditionValue: string;
  version: number;
  hitCount: number;
}

export default function DetectionRulesPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const { can } = usePermissions();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [severity, setSeverity] = React.useState<Severity>('HIGH');
  const [conditionField, setConditionField] = React.useState('action');
  const [conditionOperator, setConditionOperator] = React.useState('CONTAINS');
  const [conditionValue, setConditionValue] = React.useState('login_failed');

  const rulesQuery = useQuery({
    queryKey: ['rules', activeOrganization?.id],
    enabled: Boolean(accessToken && activeOrganization?.id),
    queryFn: () => apiClient.get<RuleRow[]>('/rules'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/rules', {
        name: name.trim(),
        severity,
        conditionField,
        conditionOperator,
        conditionValue: conditionValue.trim(),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setName('');
      void queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/rules/${id}/publish`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['rules'] }),
  });

  const disableMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/rules/${id}`, { status: 'DISABLED' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['rules'] }),
  });

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to author and publish detection rules."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const columns: DataTableColumn<RuleRow>[] = [
    {
      key: 'code',
      header: 'Rule ID',
      className: 'min-w-[96px] font-mono text-xs text-[#475569]',
      render: (r) => r.ruleCode,
    },
    { key: 'name', header: 'Rule Name', className: 'font-medium', render: (r) => r.name },
    {
      key: 'condition',
      header: 'Condition',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => `${r.conditionField} ${r.conditionOperator} "${r.conditionValue}"`,
    },
    { key: 'severity', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'ver', header: 'Ver', className: 'font-mono text-xs', render: (r) => `v${r.version}` },
    { key: 'hits', header: 'Hits', className: 'font-mono text-xs', render: (r) => r.hitCount },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.status !== 'ENABLED' && can(PERMISSIONS.RULES_PUBLISH) ? (
            <Button variant="primary" size="sm" onClick={() => publishMutation.mutate(r.id)}>
              Publish
            </Button>
          ) : null}
          {r.status === 'ENABLED' && can(PERMISSIONS.RULES_CREATE) ? (
            <Button variant="outline" size="sm" onClick={() => disableMutation.mutate(r.id)}>
              Disable
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="DETECT / DETECTION ENGINEERING"
        title="Detection Rules"
        description="Typed event-matching rules evaluated automatically on ingested telemetry (never executes arbitrary code)."
        actions={
          can(PERMISSIONS.RULES_CREATE) ? (
            <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
              Create rule
            </Button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        data={rulesQuery.data ?? []}
        rowKey={(r) => r.id}
        loading={rulesQuery.isLoading}
        error={rulesQuery.error instanceof Error ? rulesQuery.error.message : null}
        onRetry={() => void rulesQuery.refetch()}
        emptyTitle="No detection rules configured"
        emptyDescription="Create and publish a rule to automatically trigger alerts from incoming logs."
      />

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Detection Rule"
        description="Draft rules do not trigger alerts until published."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={createMutation.isPending}
              disabled={name.trim().length < 3 || conditionValue.trim().length === 0}
              onClick={() => createMutation.mutate()}
            >
              Create draft
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <FormField label="Rule Name" htmlFor="rule-name" required>
            <Input
              id="rule-name"
              placeholder="Repeated authentication failure"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Severity" htmlFor="rule-sev">
              <Select
                id="rule-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </Select>
            </FormField>
            <FormField label="Field" htmlFor="rule-field">
              <Select
                id="rule-field"
                value={conditionField}
                onChange={(e) => setConditionField(e.target.value)}
              >
                <option value="action">action</option>
                <option value="category">category</option>
                <option value="outcome">outcome</option>
                <option value="severity">severity</option>
                <option value="message">message</option>
                <option value="sourceIp">sourceIp</option>
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Operator" htmlFor="rule-op">
              <Select
                id="rule-op"
                value={conditionOperator}
                onChange={(e) => setConditionOperator(e.target.value)}
              >
                <option value="CONTAINS">Contains</option>
                <option value="EQUALS">Equals</option>
                <option value="EXISTS">Exists</option>
                <option value="GREATER_THAN">Greater than</option>
              </Select>
            </FormField>
            <FormField label="Value" htmlFor="rule-val" required>
              <Input
                id="rule-val"
                value={conditionValue}
                onChange={(e) => setConditionValue(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
