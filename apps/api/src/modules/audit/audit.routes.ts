import { Router, type RequestHandler } from 'express';
import { PERMISSIONS } from '@cybershield/permissions';
import { auditQuerySchema, type AuditQuery } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateQuery } from '../../middleware/validate';
import { listOrganizationAuditLogs } from './audit.service';

export function createAuditRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUDIT_READ),
    validateQuery(auditQuerySchema),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as AuditQuery;
      const result = await listOrganizationAuditLogs(req.tenant!.organizationId, query);
      sendSuccess(res, result.items, 200, { pagination: result.pagination });
    }),
  );

  return router;
}

