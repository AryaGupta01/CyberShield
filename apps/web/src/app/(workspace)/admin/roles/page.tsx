'use client';

import { Badge, DataTable, PageHeader, type DataTableColumn } from '@cybershield/ui';
import { DEFAULT_ROLES, type RoleDefinition } from '@cybershield/permissions';

export default function RolesPage() {
  const columns: DataTableColumn<RoleDefinition>[] = [
    {
      key: 'name',
      header: 'Role',
      className: 'min-w-[190px] font-medium',
      render: (r) => (
        <div>
          <div className="text-[#0F172A]">{r.name}</div>
          <div className="font-mono text-[11px] text-[#64748B]">{r.key}</div>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Scope',
      className: 'min-w-[120px]',
      render: (r) => (
        <Badge variant={r.scope === 'PLATFORM' ? 'warning' : 'info'}>{r.scope}</Badge>
      ),
    },
    {
      key: 'permissions',
      header: 'Permissions',
      className: 'whitespace-normal',
      render: (r) => (
        <div className="flex flex-wrap gap-1 py-1">
          {r.permissions.map((perm) => (
            <span
              key={perm}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#475569]"
            >
              {perm}
            </span>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="ADMINISTRATION / RBAC"
        title="Roles and Permissions"
        description="Canonical permission registry sourced directly from @cybershield/permissions. Platform operators do NOT receive default access to private tenant security data."
      />
      <DataTable
        columns={columns}
        data={DEFAULT_ROLES}
        rowKey={(r) => r.key}
      />
    </div>
  );
}
