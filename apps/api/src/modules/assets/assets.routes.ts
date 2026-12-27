import { Router, type RequestHandler } from 'express';
import { AssetModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createAssetSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createAssetsRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await AssetModel.find({ organizationId: orgId }).sort({ updatedAt: -1 }).lean();
      sendSuccess(
        res,
        rows.map((a) => ({
          id: a._id.toString(),
          hostname: a.hostname,
          ipAddress: a.ipAddress,
          type: a.type,
          environment: a.environment,
          criticality: a.criticality,
          owner: a.owner,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    validateBody(createAssetSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      try {
        const created = await AssetModel.create({ organizationId: orgId, ...req.body });
        sendSuccess(res, { id: created._id.toString() }, 201);
      } catch (err) {
        if ((err as { code?: number })?.code === 11000)
          throw AppError.conflict('Asset hostname already exists');
        throw err;
      }
    }),
  );
  router.delete(
    '/:assetId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      await AssetModel.deleteOne({ _id: req.params.assetId, organizationId: orgId });
      sendSuccess(res, { deleted: true });
    }),
  );
  return router;
}
