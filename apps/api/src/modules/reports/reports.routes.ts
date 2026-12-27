import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  ComplianceControlModel,
  DataSourceModel,
  IncidentModel,
  ReportModel,
  SecurityEventModel,
  VulnerabilityModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createReportSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';

export function createReportsRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.REPORTS_GENERATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await ReportModel.find({ organizationId: orgId })
        .sort({ generatedAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((r) => ({
          id: r._id.toString(),
          title: r.title,
          type: r.type,
          snapshot: r.snapshot,
          generatedBy: r.generatedBy,
          generatedAt: r.generatedAt,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.REPORTS_GENERATE),
    validateBody(createReportSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const [events, alerts, incidents, sources, vulns, controls] = await Promise.all([
        SecurityEventModel.countDocuments({ organizationId: orgId }),
        AlertModel.countDocuments({ organizationId: orgId }),
        IncidentModel.countDocuments({ organizationId: orgId }),
        DataSourceModel.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
        VulnerabilityModel.countDocuments({ organizationId: orgId, status: 'OPEN' }),
        ComplianceControlModel.countDocuments({ organizationId: orgId, status: 'IMPLEMENTED' }),
      ]);
      const created = await ReportModel.create({
        organizationId: orgId,
        title: req.body.title,
        type: req.body.type,
        snapshot: {
          events,
          alerts,
          incidents,
          activeSources: sources,
          openVulnerabilities: vulns,
          implementedControls: controls,
        },
        generatedBy: req.principal!.email,
        generatedAt: new Date(),
      });
      sendSuccess(res, { id: created._id.toString(), snapshot: created.snapshot }, 201);
    }),
  );
  return router;
}
