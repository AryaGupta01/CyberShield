import { Router, type RequestHandler } from 'express';
import { ThreatIndicatorModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createIocSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createIocsRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await ThreatIndicatorModel.find({ organizationId: orgId })
        .sort({ updatedAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((i) => ({
          id: i._id.toString(),
          type: i.type,
          value: i.value,
          confidence: i.confidence,
          source: i.source,
          notes: i.notes,
          createdAt: i.createdAt,
        })),
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_UPDATE),
    validateBody(createIocSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      try {
        const created = await ThreatIndicatorModel.create({
          organizationId: orgId,
          type: req.body.type,
          value: req.body.value,
          confidence: req.body.confidence,
          source: req.body.source,
          notes: req.body.notes ?? '',
          createdBy: req.principal!.userId,
        });
        sendSuccess(res, { id: created._id.toString() }, 201);
      } catch (err) {
        if ((err as { code?: number })?.code === 11000) {
          throw AppError.conflict('This indicator already exists in your organization');
        }
        throw err;
      }
    }),
  );

  router.delete(
    '/:iocId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_UPDATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const result = await ThreatIndicatorModel.deleteOne({
        _id: req.params.iocId,
        organizationId: orgId,
      });
      if (result.deletedCount === 0) throw AppError.notFound('IOC not found');
      sendSuccess(res, { deleted: true });
    }),
  );

  return router;
}
