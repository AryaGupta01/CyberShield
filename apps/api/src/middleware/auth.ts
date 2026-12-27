import type { NextFunction, Request, Response } from 'express';
import type { ApiEnv } from '@cybershield/config';
import { MembershipModel, SessionModel, UserModel } from '@cybershield/database';
import {
  hasAllPermissions,
  resolvePermissionsForRoles,
  type Permission,
} from '@cybershield/permissions';
import { objectIdSchema } from '@cybershield/validation';
import { AppError } from '../lib/errors';
import { verifyAccessToken } from '../lib/jwt';

export function createRequireAuth(env: ApiEnv) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw AppError.unauthorized('Missing bearer access token');
      }
      const token = authHeader.slice(7).trim();
      if (!token) {
        throw AppError.unauthorized('Empty bearer access token');
      }

      let payload;
      try {
        payload = verifyAccessToken(env, token);
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message.toLowerCase().includes('expired')) {
          throw AppError.unauthorized('Access token has expired', 'TOKEN_EXPIRED');
        }
        throw AppError.unauthorized('Invalid access token', 'INVALID_TOKEN');
      }

      const session = await SessionModel.findOne({
        _id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean();

      if (!session) {
        throw AppError.unauthorized('Session is invalid or has been revoked', 'INVALID_TOKEN');
      }

      const user = await UserModel.findById(payload.sub).lean();
      if (!user || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
        throw AppError.forbidden('Account is not active');
      }

      req.principal = {
        userId: user._id.toString(),
        email: user.email,
        sessionId: session._id.toString(),
        isPlatformAdmin: user.isPlatformAdmin,
        organizationId: session.activeOrganizationId?.toString(),
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Resolves and verifies tenant membership strictly on the server.
 * NEVER trusts client-supplied organizationId without an ACTIVE Membership record.
 */
export async function requireTenantContext(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.principal) {
      throw AppError.unauthorized();
    }

    const headerOrgId = req.header('x-organization-id');
    const paramOrgId =
      typeof req.params.organizationId === 'string' ? req.params.organizationId : undefined;
    const candidateOrgId = paramOrgId ?? headerOrgId ?? req.principal.organizationId;

    if (!candidateOrgId) {
      throw AppError.forbidden(
        'Active organization context is required',
        'TENANT_CONTEXT_REQUIRED',
      );
    }

    const validOrg = objectIdSchema.safeParse(candidateOrgId);
    if (!validOrg.success) {
      throw AppError.forbidden('Invalid organization context', 'TENANT_ACCESS_DENIED');
    }

    const membership = await MembershipModel.findOne({
      organizationId: validOrg.data,
      userId: req.principal.userId,
      status: 'ACTIVE',
    }).lean();

    if (!membership) {
      throw AppError.forbidden(
        'Cross-tenant access denied: no active membership in target organization',
        'TENANT_ACCESS_DENIED',
      );
    }

    const permissions = resolvePermissionsForRoles(membership.roleKeys);
    req.tenant = {
      organizationId: membership.organizationId.toString(),
      membershipId: membership._id.toString(),
      roleKeys: membership.roleKeys,
      permissions,
    };
    req.principal.organizationId = req.tenant.organizationId;
    req.principal.roleKeys = req.tenant.roleKeys;
    req.principal.permissions = req.tenant.permissions;

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Fail-closed permission enforcement middleware.
 */
export function requirePermissions(...required: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.principal || !req.tenant) {
      next(AppError.forbidden('Tenant authorization context missing', 'TENANT_CONTEXT_REQUIRED'));
      return;
    }
    if (!hasAllPermissions(req.tenant.permissions, required)) {
      next(AppError.forbidden('You do not have the required permission for this action'));
      return;
    }
    next();
  };
}

export function requirePlatformAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.principal || !req.principal.isPlatformAdmin) {
    next(AppError.forbidden('Platform operator privileges required'));
    return;
  }
  next();
}
