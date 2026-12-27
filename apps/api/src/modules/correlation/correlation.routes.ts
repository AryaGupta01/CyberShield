import { Router, type RequestHandler } from 'express';
import { AlertModel, ThreatIndicatorModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

const SEVERITY_WEIGHT: Record<string, number> = {
  CRITICAL: 40,
  HIGH: 30,
  MEDIUM: 20,
  LOW: 10,
  INFO: 5,
};

export function createCorrelationRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);

      const [alerts, iocs] = await Promise.all([
        AlertModel.find({ organizationId: orgId }).sort({ lastSeenAt: -1 }).limit(500).lean(),
        ThreatIndicatorModel.find({ organizationId: orgId, type: 'IP' }).lean(),
      ]);

      const iocMap = new Map(iocs.map((i) => [i.value.toLowerCase(), i]));
      const groups = new Map<
        string,
        {
          entityKey: string;
          sourceIp: string;
          alerts: typeof alerts;
          maxSeverity: string;
        }
      >();

      for (const alert of alerts) {
        const ip = alert.sourceIp?.trim() || 'unattributed';
        const existing = groups.get(ip);
        if (!existing) {
          groups.set(ip, {
            entityKey: `ip:${ip}`,
            sourceIp: ip,
            alerts: [alert],
            maxSeverity: alert.severity,
          });
        } else {
          existing.alerts.push(alert);
          if (
            (SEVERITY_WEIGHT[alert.severity] ?? 0) > (SEVERITY_WEIGHT[existing.maxSeverity] ?? 0)
          ) {
            existing.maxSeverity = alert.severity;
          }
        }
      }

      const clusters = Array.from(groups.values()).map((group) => {
        const iocMatch = iocMap.get(group.sourceIp.toLowerCase()) ?? null;
        const severityComponent = SEVERITY_WEIGHT[group.maxSeverity] ?? 10;
        const frequencyComponent = Math.min(35, group.alerts.length * 7);
        const intelComponent = iocMatch ? 25 : 0;
        const riskScore = Math.min(100, severityComponent + frequencyComponent + intelComponent);

        return {
          entityKey: group.entityKey,
          sourceIp: group.sourceIp,
          alertCount: group.alerts.length,
          maxSeverity: group.maxSeverity,
          riskScore,
          components: {
            severity: severityComponent,
            frequency: frequencyComponent,
            threatIntelMatch: intelComponent,
          },
          matchedIoc: iocMatch
            ? { value: iocMatch.value, confidence: iocMatch.confidence, source: iocMatch.source }
            : null,
          alertCodes: group.alerts.slice(0, 6).map((a) => a.alertCode),
          lastSeenAt: group.alerts[0]?.lastSeenAt ?? null,
        };
      });

      clusters.sort((a, b) => b.riskScore - a.riskScore);

      sendSuccess(res, {
        summary: {
          totalAlertsAnalyzed: alerts.length,
          clusterCount: clusters.length,
          iocMatchedClusters: clusters.filter((c) => Boolean(c.matchedIoc)).length,
        },
        clusters,
      });
    }),
  );

  return router;
}
