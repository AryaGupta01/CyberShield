import { Types } from 'mongoose';

/**
 * Enforces mandatory tenant context in tenant-scoped repositories.
 * Throws loudly if organizationId is missing or invalid so unscoped queries
 * can never accidentally leak cross-tenant data.
 */
export function requireTenantObjectId(organizationId: string | undefined | null): Types.ObjectId {
  if (!organizationId || !Types.ObjectId.isValid(organizationId)) {
    throw new Error(
      'TENANT_CONTEXT_REQUIRED: A valid organizationId is mandatory for tenant-scoped queries',
    );
  }
  return new Types.ObjectId(organizationId);
}

export function withTenantFilter<T extends Record<string, unknown>>(
  organizationId: string,
  filter: T,
): T & { organizationId: Types.ObjectId } {
  const orgObjectId = requireTenantObjectId(organizationId);
  return {
    ...filter,
    organizationId: orgObjectId,
  };
}
