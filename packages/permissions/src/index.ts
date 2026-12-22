export const PERMISSIONS = {
  // Platform operations (explicitly do NOT grant access to private tenant security data)
  PLATFORM_TENANTS_READ: 'platform:tenants:read',
  PLATFORM_TENANTS_MANAGE: 'platform:tenants:manage',
  PLATFORM_SYSTEM_HEALTH: 'platform:system:health',
  PLATFORM_FEATURE_FLAGS_MANAGE: 'platform:feature_flags:manage',

  // Organization & membership
  ORGANIZATION_READ: 'organization:read',
  ORGANIZATION_UPDATE: 'organization:update',
  MEMBERS_INVITE: 'members:invite',
  MEMBERS_MANAGE: 'members:manage',
  API_KEYS_MANAGE: 'api_keys:manage',

  // Logs & sources
  LOGS_READ: 'logs:read',
  LOGS_EXPORT: 'logs:export',
  SOURCES_CREATE: 'sources:create',
  SOURCES_MANAGE: 'sources:manage',

  // Detection, alerts & incidents
  ALERTS_READ: 'alerts:read',
  ALERTS_ASSIGN: 'alerts:assign',
  ALERTS_UPDATE: 'alerts:update',
  INCIDENTS_CREATE: 'incidents:create',
  INCIDENTS_MANAGE: 'incidents:manage',
  RULES_CREATE: 'rules:create',
  RULES_PUBLISH: 'rules:publish',

  // SOAR & automation
  AUTOMATION_EXECUTE: 'automation:execute',
  AUTOMATION_APPROVE: 'automation:approve',

  // Evidence, compliance, reports & audit
  EVIDENCE_READ: 'evidence:read',
  REPORTS_GENERATE: 'reports:generate',
  AUDIT_READ: 'audit:read',

  // Billing
  BILLING_MANAGE: 'billing:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  'platform:tenants:read': 'View tenant metadata and provisioning status',
  'platform:tenants:manage': 'Provision, suspend, or configure tenant workspaces',
  'platform:system:health': 'View platform operational health and queue metrics',
  'platform:feature_flags:manage': 'Manage platform feature flags',
  'organization:read': 'View organization profile and settings',
  'organization:update': 'Update organization configuration and retention settings',
  'members:invite': 'Invite new members to the organization',
  'members:manage': 'Change member roles, suspend, or remove members',
  'api_keys:manage': 'Create and revoke organization API keys',
  'logs:read': 'Search and view security logs and telemetry',
  'logs:export': 'Export logs and search results (audited)',
  'sources:create': 'Register new log and telemetry sources',
  'sources:manage': 'Configure, rotate credentials for, or disconnect sources',
  'alerts:read': 'View alerts and alert evidence',
  'alerts:assign': 'Assign alerts to team members',
  'alerts:update': 'Triage, acknowledge, suppress, or close alerts',
  'incidents:create': 'Create security incidents',
  'incidents:manage': 'Manage incident state, tasks, timeline, and closure',
  'rules:create': 'Create and edit draft detection rules',
  'rules:publish': 'Approve and publish versioned detection rules',
  'automation:execute': 'Run approved or dry-run automation playbooks',
  'automation:approve': 'Approve high-impact response actions',
  'evidence:read': 'Access evidence vault records and chain of custody',
  'reports:generate': 'Generate and export security and governance reports',
  'audit:read': 'Read organization audit log entries',
  'billing:manage': 'Manage subscription plan, invoices, and usage quotas',
};

export const ROLE_KEYS = {
  PLATFORM_SUPER_ADMIN: 'platform_super_admin',
  ORGANIZATION_OWNER: 'organization_owner',
  ORGANIZATION_ADMIN: 'organization_admin',
  SOC_MANAGER: 'soc_manager',
  SECURITY_ANALYST: 'security_analyst',
  DETECTION_ENGINEER: 'detection_engineer',
  INCIDENT_RESPONDER: 'incident_responder',
  COMPLIANCE_OFFICER: 'compliance_officer',
  AUDITOR: 'auditor',
  VIEWER: 'viewer',
} as const;

export type RoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];

export interface RoleDefinition {
  key: RoleKey;
  name: string;
  scope: 'PLATFORM' | 'ORGANIZATION';
  description: string;
  permissions: readonly Permission[];
}

export const DEFAULT_ROLES: readonly RoleDefinition[] = [
  {
    key: ROLE_KEYS.PLATFORM_SUPER_ADMIN,
    name: 'Platform Super Admin',
    scope: 'PLATFORM',
    description:
      'Operates platform infrastructure and tenant provisioning. Does NOT automatically access private tenant security data.',
    permissions: [
      PERMISSIONS.PLATFORM_TENANTS_READ,
      PERMISSIONS.PLATFORM_TENANTS_MANAGE,
      PERMISSIONS.PLATFORM_SYSTEM_HEALTH,
      PERMISSIONS.PLATFORM_FEATURE_FLAGS_MANAGE,
    ],
  },
  {
    key: ROLE_KEYS.ORGANIZATION_OWNER,
    name: 'Organization Owner',
    scope: 'ORGANIZATION',
    description: 'Full control over the organization, members, policies, security ops, and billing.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.ORGANIZATION_UPDATE,
      PERMISSIONS.MEMBERS_INVITE,
      PERMISSIONS.MEMBERS_MANAGE,
      PERMISSIONS.API_KEYS_MANAGE,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.LOGS_EXPORT,
      PERMISSIONS.SOURCES_CREATE,
      PERMISSIONS.SOURCES_MANAGE,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.ALERTS_ASSIGN,
      PERMISSIONS.ALERTS_UPDATE,
      PERMISSIONS.INCIDENTS_CREATE,
      PERMISSIONS.INCIDENTS_MANAGE,
      PERMISSIONS.RULES_CREATE,
      PERMISSIONS.RULES_PUBLISH,
      PERMISSIONS.AUTOMATION_EXECUTE,
      PERMISSIONS.AUTOMATION_APPROVE,
      PERMISSIONS.EVIDENCE_READ,
      PERMISSIONS.REPORTS_GENERATE,
      PERMISSIONS.AUDIT_READ,
      PERMISSIONS.BILLING_MANAGE,
    ],
  },
  {
    key: ROLE_KEYS.ORGANIZATION_ADMIN,
    name: 'Organization Admin',
    scope: 'ORGANIZATION',
    description: 'Administers workspace settings, members, sources, and operations without billing.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.ORGANIZATION_UPDATE,
      PERMISSIONS.MEMBERS_INVITE,
      PERMISSIONS.MEMBERS_MANAGE,
      PERMISSIONS.API_KEYS_MANAGE,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.LOGS_EXPORT,
      PERMISSIONS.SOURCES_CREATE,
      PERMISSIONS.SOURCES_MANAGE,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.ALERTS_ASSIGN,
      PERMISSIONS.ALERTS_UPDATE,
      PERMISSIONS.INCIDENTS_CREATE,
      PERMISSIONS.INCIDENTS_MANAGE,
      PERMISSIONS.RULES_CREATE,
      PERMISSIONS.RULES_PUBLISH,
      PERMISSIONS.AUTOMATION_EXECUTE,
      PERMISSIONS.EVIDENCE_READ,
      PERMISSIONS.REPORTS_GENERATE,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    key: ROLE_KEYS.SOC_MANAGER,
    name: 'SOC Manager',
    scope: 'ORGANIZATION',
    description: 'Oversees SOC queue, incidents, detection publishing, and response approvals.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.LOGS_EXPORT,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.ALERTS_ASSIGN,
      PERMISSIONS.ALERTS_UPDATE,
      PERMISSIONS.INCIDENTS_CREATE,
      PERMISSIONS.INCIDENTS_MANAGE,
      PERMISSIONS.RULES_CREATE,
      PERMISSIONS.RULES_PUBLISH,
      PERMISSIONS.AUTOMATION_EXECUTE,
      PERMISSIONS.AUTOMATION_APPROVE,
      PERMISSIONS.EVIDENCE_READ,
      PERMISSIONS.REPORTS_GENERATE,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    key: ROLE_KEYS.SECURITY_ANALYST,
    name: 'Security Analyst',
    scope: 'ORGANIZATION',
    description: 'Triages alerts, searches logs, and collaborates on incidents.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.ALERTS_ASSIGN,
      PERMISSIONS.ALERTS_UPDATE,
      PERMISSIONS.INCIDENTS_CREATE,
      PERMISSIONS.EVIDENCE_READ,
    ],
  },
  {
    key: ROLE_KEYS.DETECTION_ENGINEER,
    name: 'Detection Engineer',
    scope: 'ORGANIZATION',
    description: 'Authors, tests, and publishes detection rules and manages log sources.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.SOURCES_CREATE,
      PERMISSIONS.SOURCES_MANAGE,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.RULES_CREATE,
      PERMISSIONS.RULES_PUBLISH,
    ],
  },
  {
    key: ROLE_KEYS.INCIDENT_RESPONDER,
    name: 'Incident Responder',
    scope: 'ORGANIZATION',
    description: 'Leads incident containment, evidence collection, and approved playbook execution.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.LOGS_READ,
      PERMISSIONS.LOGS_EXPORT,
      PERMISSIONS.ALERTS_READ,
      PERMISSIONS.ALERTS_UPDATE,
      PERMISSIONS.INCIDENTS_CREATE,
      PERMISSIONS.INCIDENTS_MANAGE,
      PERMISSIONS.AUTOMATION_EXECUTE,
      PERMISSIONS.EVIDENCE_READ,
    ],
  },
  {
    key: ROLE_KEYS.COMPLIANCE_OFFICER,
    name: 'Compliance Officer',
    scope: 'ORGANIZATION',
    description: 'Manages governance evidence, audit reviews, and compliance reporting.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.EVIDENCE_READ,
      PERMISSIONS.REPORTS_GENERATE,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    key: ROLE_KEYS.AUDITOR,
    name: 'Auditor',
    scope: 'ORGANIZATION',
    description: 'Read-only access to organization metadata, evidence, and audit logs.',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.EVIDENCE_READ,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    key: ROLE_KEYS.VIEWER,
    name: 'Viewer',
    scope: 'ORGANIZATION',
    description: 'Minimal read-only access to basic organization overview.',
    permissions: [PERMISSIONS.ORGANIZATION_READ, PERMISSIONS.ALERTS_READ],
  },
];

export const ROLE_PERMISSION_MAP: ReadonlyMap<string, ReadonlySet<Permission>> = new Map(
  DEFAULT_ROLES.map((role) => [role.key, new Set(role.permissions)]),
);

export function getRoleDefinition(roleKey: string): RoleDefinition | undefined {
  return DEFAULT_ROLES.find((role) => role.key === roleKey);
}

export function resolvePermissionsForRoles(roleKeys: readonly string[]): Permission[] {
  const result = new Set<Permission>();
  for (const key of roleKeys) {
    const rolePermissions = ROLE_PERMISSION_MAP.get(key);
    if (rolePermissions) {
      for (const perm of rolePermissions) {
        result.add(perm);
      }
    }
  }
  return Array.from(result);
}

/**
 * Deny-by-default single permission check.
 */
export function hasPermission(
  grantedPermissions: readonly string[] | ReadonlySet<string>,
  required: Permission,
): boolean {
  if (Array.isArray(grantedPermissions)) {
    return grantedPermissions.includes(required);
  }
  return (grantedPermissions as ReadonlySet<string>).has(required);
}

/**
 * Deny-by-default check requiring ALL specified permissions.
 */
export function hasAllPermissions(
  grantedPermissions: readonly string[] | ReadonlySet<string>,
  required: readonly Permission[],
): boolean {
  if (required.length === 0) {
    return false;
  }
  return required.every((perm) => hasPermission(grantedPermissions, perm));
}

/**
 * Deny-by-default check requiring ANY of the specified permissions.
 */
export function hasAnyPermission(
  grantedPermissions: readonly string[] | ReadonlySet<string>,
  required: readonly Permission[],
): boolean {
  if (required.length === 0) {
    return false;
  }
  return required.some((perm) => hasPermission(grantedPermissions, perm));
}

