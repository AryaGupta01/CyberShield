import { Router, type RequestHandler } from 'express';
import { VulnerabilityModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createVulnerabilitySchema, updateVulnerabilitySchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createVulnerabilitiesRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await VulnerabilityModel.find({ organizationId: orgId })
        .sort({ cvssScore: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((v) => ({
          id: v._id.toString(),
          cveId: v.cveId,
          title: v.title,
          severity: v.severity,
          assetHostname: v.assetHostname,
          cvssScore: v.cvssScore,
          status: v.status,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    validateBody(createVulnerabilitySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const created = await VulnerabilityModel.create({ organizationId: orgId, ...req.body });
      sendSuccess(res, { id: created._id.toString() }, 201);
    }),
  );
  router.patch(
    '/:vulnId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    validateBody(updateVulnerabilitySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await VulnerabilityModel.findOneAndUpdate(
        { _id: req.params.vulnId, organizationId: orgId },
        { $set: req.body },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Vulnerability not found');
      sendSuccess(res, { id: updated._id.toString(), status: updated.status });
    }),
  );
  return router;
}
