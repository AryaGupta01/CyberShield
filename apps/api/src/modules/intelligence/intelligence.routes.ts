import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  AssetModel,
  DataSourceModel,
  IncidentModel,
  MembershipModel,
  SecurityEventModel,
  ThreatIndicatorModel,
  VulnerabilityModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

export function createIntelligenceRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  // Threat Intel overview (real counts from ThreatIndicator)
  router.get(
    '/summary',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const iocs = await ThreatIndicatorModel.find({ organizationId: orgId }).lean();
      const byType = ['IP', 'DOMAIN', 'URL', 'HASH'].map((type) => ({
        type,
        count: iocs.filter((i) => i.type === type).length,
      }));
      sendSuccess(res, {
        totalIocs: iocs.length,
        highConfidenceCount: iocs.filter((i) => i.confidence >= 80).length,
        byType,
      });
    }),
  );

  // Privacy-safe internal IP lookup
  router.get(
    '/ip',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const ip = typeof req.query.ip === 'string' ? req.query.ip.trim() : '';
      if (!ip) {
        sendSuccess(res, { ip: '', iocs: [], alertsCount: 0, eventsCount: 0 });
        return;
      }
      const [iocs, alertsCount, eventsCount] = await Promise.all([
        ThreatIndicatorModel.find({ organizationId: orgId, type: 'IP', value: ip }).lean(),
        AlertModel.countDocuments({ organizationId: orgId, sourceIp: ip }),
        SecurityEventModel.countDocuments({ organizationId: orgId, sourceIp: ip }),
      ]);
      sendSuccess(res, {
        ip,
        iocs: iocs.map((i) => ({
          id: i._id.toString(),
          value: i.value,
          confidence: i.confidence,
          source: i.source,
        })),
        alertsCount,
        eventsCount,
      });
    }),
  );

  // Exposure prioritization (Vulnerabilities joined with Asset criticality)
  router.get(
    '/exposure',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const [vulns, assets] = await Promise.all([
        VulnerabilityModel.find({ organizationId: orgId, status: { $ne: 'CLOSED' } }).lean(),
        AssetModel.find({ organizationId: orgId }).lean(),
      ]);
      const assetMap = new Map(assets.map((a) => [a.hostname.toLowerCase(), a]));
      const items = vulns
        .map((v) => {
          const asset = assetMap.get((v.assetHostname || '').toLowerCase());
          const critBoost =
            asset?.criticality === 'CRITICAL' ? 2 : asset?.criticality === 'HIGH' ? 1 : 0;
          return {
            id: v._id.toString(),
            cveId: v.cveId,
            title: v.title,
            assetHostname: v.assetHostname || 'unassigned',
            assetCriticality: asset?.criticality ?? 'UNKNOWN',
            cvssScore: v.cvssScore,
            priorityScore: Math.min(10, Math.round((v.cvssScore + critBoost) * 10) / 10),
            status: v.status,
          };
        })
        .sort((a, b) => b.priorityScore - a.priorityScore);
      sendSuccess(res, { items });
    }),
  );

  // Entity Relationship Graph (observed edges only)
  router.get(
    '/graph',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const alerts = await AlertModel.find({ organizationId: orgId })
        .populate<{ linkedIncidentId: { incidentCode: string; title: string } | null }>(
          'linkedIncidentId',
          'incidentCode title',
        )
        .sort({ lastSeenAt: -1 })
        .limit(50)
        .lean();

      const edges = alerts.map((a) => ({
        id: a._id.toString(),
        sourceEntity: a.sourceIp ?? 'unattributed',
        relation: 'TRIGGERED',
        alertCode: a.alertCode,
        severity: a.severity,
        targetIncident: a.linkedIncidentId ? a.linkedIncidentId.incidentCode : null,
      }));
      sendSuccess(res, { edgeCount: edges.length, edges });
    }),
  );

  // Identity inventory & MFA coverage
  router.get(
    '/identities',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const members = await MembershipModel.find({
        organizationId: orgId,
        status: { $ne: 'REMOVED' },
      })
        .populate<{
          userId: {
            _id: { toString(): string };
            email: string;
            fullName: string;
            status: string;
            mfaEnabled: boolean;
          };
        }>('userId', 'email fullName status mfaEnabled')
        .lean();
      sendSuccess(
        res,
        members.map((m) => ({
          id: m.userId._id.toString(),
          fullName: m.userId.fullName,
          email: m.userId.email,
          roleKeys: m.roleKeys,
          status: m.userId.status,
          mfaEnabled: Boolean(m.userId.mfaEnabled),
        })),
      );
    }),
  );

  // Network activity aggregation by source IP
  router.get(
    '/network',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.LOGS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const topSources = await SecurityEventModel.aggregate<{
        _id: string;
        count: number;
        lastSeen: Date;
      }>([
        { $match: { organizationId: orgId, sourceIp: { $nin: [null, ''] } } },
        { $group: { _id: '$sourceIp', count: { $sum: 1 }, lastSeen: { $max: '$eventTime' } } },
        { $sort: { count: -1 } },
        { $limit: 25 },
      ]);
      sendSuccess(
        res,
        topSources.map((s) => ({
          sourceIp: s._id,
          eventCount: s.count,
          lastSeen: s.lastSeen,
        })),
      );
    }),
  );

  // Evidence-grounded read-only Copilot query assistant (NO LLM hallucination, NO write actions)
  router.post(
    '/assistant',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 400) : '';

      const [openAlerts, openIncidents, activeSources, eventsCount, criticalVulns] =
        await Promise.all([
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
          VulnerabilityModel.countDocuments({
            organizationId: orgId,
            severity: 'CRITICAL',
            status: 'OPEN',
          }),
        ]);

      const answer = `Grounded workspace snapshot (read-only): ${openAlerts} open alerts, ${openIncidents} open incidents, ${activeSources} active telemetry sources, ${eventsCount} stored events, and ${criticalVulns} critical open vulnerabilities.`;

      sendSuccess(res, {
        question,
        mode: 'READ_ONLY_GROUNDED_QUERY',
        answer,
        evidence: { openAlerts, openIncidents, activeSources, eventsCount, criticalVulns },
        note: 'External generative LLM integration is disabled in this environment. Responses are derived strictly from live tenant MongoDB records.',
      });
    }),
  );

  return router;
}
