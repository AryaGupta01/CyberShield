import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  ApprovalRequestModel,
  ComplianceControlModel,
  DataSourceModel,
  IncidentModel,
  SecurityEventModel,
  VulnerabilityModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

export function createAnalyticsRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  // Statistical z-score anomaly detection over real hourly event volume
  router.get(
    '/anomalies',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const since = new Date(Date.now() - 7 * 86_400_000);

      const hourly = await SecurityEventModel.aggregate<{ _id: string; count: number }>([
        { $match: { organizationId: orgId, eventTime: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%dT%H:00Z', date: '$eventTime' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      const counts = hourly.map((h) => h.count);
      const mean = counts.length > 0 ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;
      const variance =
        counts.length > 0 ? counts.reduce((sum, c) => sum + (c - mean) ** 2, 0) / counts.length : 0;
      const stdDev = Math.sqrt(variance);

      const buckets = hourly.map((h) => {
        const zScore = stdDev > 0 ? Math.round(((h.count - mean) / stdDev) * 100) / 100 : 0;
        const isAnomaly = stdDev > 0 && Math.abs(zScore) >= 2;
        return {
          bucket: h._id,
          eventCount: h.count,
          zScore,
          isAnomaly,
          explanation: isAnomaly
            ? `Volume deviates ${zScore > 0 ? '+' : ''}${zScore}σ from 7-day baseline (${mean.toFixed(1)}/hr)`
            : 'Within normal baseline range',
        };
      });

      sendSuccess(res, {
        baseline: {
          meanPerHour: Math.round(mean * 100) / 100,
          stdDev: Math.round(stdDev * 100) / 100,
          bucketsAnalyzed: buckets.length,
          anomalyCount: buckets.filter((b) => b.isAnomaly).length,
          method: 'Statistical Z-Score (threshold |z| >= 2.0)',
        },
        buckets: buckets.reverse(),
      });
    }),
  );

  // Executive Dashboard live posture & SLA metrics
  router.get(
    '/executive',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.REPORTS_GENERATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);

      const [
        totalIncidents,
        closedIncidents,
        openAlerts,
        criticalVulns,
        totalControls,
        implementedControls,
        activeSources,
        totalEvents,
      ] = await Promise.all([
        IncidentModel.countDocuments({ organizationId: orgId }),
        IncidentModel.countDocuments({
          organizationId: orgId,
          status: { $in: ['CLOSED', 'RECOVERED'] },
        }),
        AlertModel.countDocuments({
          organizationId: orgId,
          status: { $in: ['OPEN', 'ACKNOWLEDGED', 'INVESTIGATING'] },
        }),
        VulnerabilityModel.countDocuments({
          organizationId: orgId,
          severity: 'CRITICAL',
          status: 'OPEN',
        }),
        ComplianceControlModel.countDocuments({ organizationId: orgId }),
        ComplianceControlModel.countDocuments({ organizationId: orgId, status: 'IMPLEMENTED' }),
        DataSourceModel.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
        SecurityEventModel.countDocuments({ organizationId: orgId }),
      ]);

      const closureRate =
        totalIncidents > 0 ? Math.round((closedIncidents / totalIncidents) * 100) : null;
      const controlCoverage =
        totalControls > 0 ? Math.round((implementedControls / totalControls) * 100) : null;

      sendSuccess(res, {
        metrics: {
          totalIncidents,
          closedIncidents,
          closureRatePercent: closureRate,
          openAlerts,
          openCriticalVulnerabilities: criticalVulns,
          totalControls,
          implementedControls,
          controlCoveragePercent: controlCoverage,
          activeSources,
          totalEvents,
        },
      });
    }),
  );

  // My Tasks queue aggregating real open items
  router.get(
    '/tasks',
    requireAuth,
    requireTenantContext,
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);

      const [incidents, approvals, alerts] = await Promise.all([
        IncidentModel.find({ organizationId: orgId, status: { $nin: ['CLOSED', 'RECOVERED'] } })
          .sort({ updatedAt: -1 })
          .limit(10)
          .lean(),
        ApprovalRequestModel.find({ organizationId: orgId, status: 'PENDING' })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
        AlertModel.find({ organizationId: orgId, status: 'OPEN' })
          .sort({ lastSeenAt: -1 })
          .limit(10)
          .lean(),
      ]);

      const tasks = [
        ...approvals.map((a) => ({
          id: `apr-${a._id.toString()}`,
          kind: 'APPROVAL',
          title: a.title,
          status: a.status,
          href: '/respond/approvals',
          updatedAt: a.createdAt,
        })),
        ...incidents.map((i) => ({
          id: `inc-${i._id.toString()}`,
          kind: 'INCIDENT',
          title: `${i.incidentCode} · ${i.title}`,
          status: i.status,
          href: '/respond/incidents',
          updatedAt: i.updatedAt,
        })),
        ...alerts.map((al) => ({
          id: `alt-${al._id.toString()}`,
          kind: 'ALERT',
          title: `${al.alertCode} · ${al.title}`,
          status: al.status,
          href: '/detect/alerts',
          updatedAt: al.lastSeenAt,
        })),
      ];

      tasks.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      sendSuccess(res, {
        summary: {
          pendingApprovals: approvals.length,
          openIncidents: incidents.length,
          openAlerts: alerts.length,
          totalTasks: tasks.length,
        },
        tasks,
      });
    }),
  );

  return router;
}
