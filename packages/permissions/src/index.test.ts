import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROLES,
  PERMISSIONS,
  ROLE_KEYS,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  resolvePermissionsForRoles,
} from './index';

describe('permissions', () => {
  it('denies platform super admin access to private tenant security data by default', () => {
    const perms = resolvePermissionsForRoles([ROLE_KEYS.PLATFORM_SUPER_ADMIN]);
    expect(hasPermission(perms, PERMISSIONS.PLATFORM_TENANTS_READ)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.LOGS_READ)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.ALERTS_READ)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.EVIDENCE_READ)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.INCIDENTS_MANAGE)).toBe(false);
  });

  it('grants organization owner full tenant permissions without platform permissions', () => {
    const perms = resolvePermissionsForRoles([ROLE_KEYS.ORGANIZATION_OWNER]);
    expect(hasPermission(perms, PERMISSIONS.ORGANIZATION_UPDATE)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.BILLING_MANAGE)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.PLATFORM_TENANTS_MANAGE)).toBe(false);
  });

  it('denies by default for unknown roles and empty requirement lists', () => {
    expect(resolvePermissionsForRoles(['nonexistent_role'])).toEqual([]);
    expect(hasAllPermissions([PERMISSIONS.LOGS_READ], [])).toBe(false);
    expect(hasAnyPermission([PERMISSIONS.LOGS_READ], [])).toBe(false);
    expect(hasPermission([], PERMISSIONS.AUDIT_READ)).toBe(false);
  });

  it('defines all 10 required initial roles', () => {
    expect(DEFAULT_ROLES).toHaveLength(10);
  });

  it('evaluates combined role permissions accurately', () => {
    const perms = resolvePermissionsForRoles([ROLE_KEYS.VIEWER, ROLE_KEYS.AUDITOR]);
    expect(hasAllPermissions(perms, [PERMISSIONS.ORGANIZATION_READ, PERMISSIONS.AUDIT_READ])).toBe(
      true,
    );
    expect(hasPermission(perms, PERMISSIONS.MEMBERS_MANAGE)).toBe(false);
  });
});

