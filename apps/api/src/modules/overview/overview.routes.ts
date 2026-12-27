import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  DataSourceModel,
  DetectionRuleModel,
  IncidentModel,
  SecurityEventModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requireTenantContext } from '../../middleware/auth';

export function createOverviewRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);

      const [
        openAlerts,
        openIncidents,
        activeSources,
        eventsIngested,
        enabledRules,
        recentAlerts,
        recentIncidents,
        severityAgg,
      ] = await Promise.all([
        AlertModel.countDocuments({
          organizationId: orgId,
          status: { $in: ['OPEN', 'ACKNOWLEDGED', 'INVESTIGATING'] },
        }),
        IncidentModel.countDocuments({
          organizationId: orgId,
          status: { $nin: ['CLOSED', 'RECOVERED'] },
        }),
        DataSourceModel.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
        SecurityEventModel.countDocuments({ organizationId: orgId }),
        DetectionRuleModel.countDocuments({ organizationId: orgId, status: 'ENABLED' }),
        AlertModel.find({ organizationId: orgId }).sort({ lastSeenAt: -1 }).limit(5).lean(),
        IncidentModel.find({ organizationId: orgId }).sort({ updatedAt: -1 }).limit(5).lean(),
        AlertModel.aggregate<{ _id: string; count: number }>([
          { $match: { organizationId: orgId } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ]),
      ]);

      sendSuccess(res, {
        kpis: {
          openAlerts,
          openIncidents,
          activeSources,
          eventsIngested,
          enabledRules,
        },
        alertsBySeverity: severityAgg.map((row) => ({ severity: row._id, count: row.count })),
        recentAlerts: recentAlerts.map((a) => ({
          id: a._id.toString(),
          alertCode: a.alertCode,
          title: a.title,
          severity: a.severity,
          status: a.status,
          lastSeenAt: a.lastSeenAt,
        })),
        recentIncidents: recentIncidents.map((i) => ({
          id: i._id.toString(),
          incidentCode: i.incidentCode,
          title: i.title,
          severity: i.severity,
          status: i.status,
          updatedAt: i.updatedAt,
        })),
      });
    }),
  );

  return router;
}
