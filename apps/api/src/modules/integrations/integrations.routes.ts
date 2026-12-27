import { Router, type RequestHandler } from 'express';
import { IntegrationModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { validateOutboundUrl } from '@cybershield/security';
import { createIntegrationSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createIntegrationsRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await IntegrationModel.find({ organizationId: orgId })
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((i) => ({
          id: i._id.toString(),
          name: i.name,
          type: i.type,
          endpointUrl: i.endpointUrl,
          status: i.status,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    validateBody(createIntegrationSchema),
    asyncHandler(async (req, res) => {
      const guard = validateOutboundUrl(req.body.endpointUrl);
      if (!guard.allowed)
        throw AppError.validation(`Blocked outbound URL (SSRF guard): ${guard.reason}`);
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const created = await IntegrationModel.create({ organizationId: orgId, ...req.body });
      sendSuccess(res, { id: created._id.toString() }, 201);
    }),
  );
  router.delete(
    '/:integrationId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      await IntegrationModel.deleteOne({ _id: req.params.integrationId, organizationId: orgId });
      sendSuccess(res, { deleted: true });
    }),
  );
  return router;
}
