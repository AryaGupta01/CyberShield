import { Router, type RequestHandler } from 'express';
import { ComplianceControlModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createControlSchema, updateControlSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createControlsRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUDIT_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await ComplianceControlModel.find({ organizationId: orgId })
        .sort({ framework: 1, controlCode: 1 })
        .lean();
      sendSuccess(
        res,
        rows.map((c) => ({
          id: c._id.toString(),
          framework: c.framework,
          controlCode: c.controlCode,
          title: c.title,
          owner: c.owner,
          status: c.status,
          evidenceNote: c.evidenceNote,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.REPORTS_GENERATE),
    validateBody(createControlSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      try {
        const created = await ComplianceControlModel.create({ organizationId: orgId, ...req.body });
        sendSuccess(res, { id: created._id.toString() }, 201);
      } catch (err) {
        if ((err as { code?: number })?.code === 11000)
          throw AppError.conflict('Control already exists for this framework');
        throw err;
      }
    }),
  );
  router.patch(
    '/:controlId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.REPORTS_GENERATE),
    validateBody(updateControlSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await ComplianceControlModel.findOneAndUpdate(
        { _id: req.params.controlId, organizationId: orgId },
        { $set: req.body },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Control not found');
      sendSuccess(res, { id: updated._id.toString(), status: updated.status });
    }),
  );
  return router;
}
