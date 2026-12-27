import { Router, type RequestHandler } from 'express';
import {
  AssetModel,
  ComplianceControlModel,
  DataSourceModel,
  DetectionRuleModel,
  SecurityEventModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

export function createCoverageRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const excludeSourceId =
        typeof req.query.excludeSourceId === 'string' && req.query.excludeSourceId.length === 24
          ? req.query.excludeSourceId
          : null;

      const [sources, rules, assets, controls] = await Promise.all([
        DataSourceModel.find({ organizationId: orgId }).lean(),
        DetectionRuleModel.find({ organizationId: orgId }).lean(),
        AssetModel.find({ organizationId: orgId }).lean(),
        ComplianceControlModel.find({ organizationId: orgId }).lean(),
      ]);

      const nowMs = Date.now();
      const activeSources = sources.filter(
        (s) => s.status === 'ACTIVE' && s._id.toString() !== excludeSourceId,
      );
      const activeSourceIds = activeSources.map((s) => s._id);

      const staleSources = activeSources.filter((s) => {
        if (!s.lastHeartbeatAt) return true;
        return nowMs - new Date(s.lastHeartbeatAt).getTime() > 24 * 3600 * 1000;
      });

      const observedCategories = await SecurityEventModel.distinct('category', {
        organizationId: orgId,
        ...(excludeSourceId ? { sourceId: { $in: activeSourceIds } } : {}),
      });

      const enabledRules = rules.filter((r) => r.status === 'ENABLED');
      const totalEventsWithSources = activeSources.reduce(
        (sum, s) => sum + (s.eventsIngestedCount ?? 0),
        0,
      );

      // Transparent modeled coverage heuristic (0–100) clearly labeled as modeled
      let modeledScore = 0;
      if (activeSources.length > 0) modeledScore += 30;
      if (activeSources.length > 0 && staleSources.length === 0) modeledScore += 15;
      if (totalEventsWithSources > 0) modeledScore += 20;
      if (enabledRules.length > 0) modeledScore += 20;
      if (controls.some((c) => c.status === 'IMPLEMENTED')) modeledScore += 15;

      const sourceRows = sources.map((s) => {
        const isSimulatedExcluded = s._id.toString() === excludeSourceId;
        const isStale =
          !s.lastHeartbeatAt || nowMs - new Date(s.lastHeartbeatAt).getTime() > 24 * 3600 * 1000;
        return {
          id: s._id.toString(),
          name: s.name,
          type: s.type,
          status: isSimulatedExcluded ? 'SIMULATED_OFFLINE' : s.status,
          eventsIngestedCount: s.eventsIngestedCount,
          stale: isStale,
        };
      });

      const ruleCoverage = enabledRules.map((r) => ({
        id: r._id.toString(),
        ruleCode: r.ruleCode,
        name: r.name,
        conditionField: r.conditionField,
        verifiedByEvents: r.hitCount > 0,
        status: r.hitCount > 0 ? 'VERIFIED' : 'MODELED_ONLY',
      }));

      sendSuccess(res, {
        summary: {
          modeledCoveragePercent: modeledScore,
          activeSourcesCount: activeSources.length,
          staleSourcesCount: staleSources.length,
          enabledRulesCount: enabledRules.length,
          verifiedRulesCount: ruleCoverage.filter((r) => r.verifiedByEvents).length,
          assetsCount: assets.length,
          criticalAssetsCount: assets.filter((a) => a.criticality === 'CRITICAL').length,
          implementedControlsCount: controls.filter((c) => c.status === 'IMPLEMENTED').length,
          observedCategories,
          simulatedExcludedSourceId: excludeSourceId,
        },
        sources: sourceRows,
        rules: ruleCoverage,
      });
    }),
  );

  return router;
}
