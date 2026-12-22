import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  AuditLogModel,
  EvidenceModel,
  IncidentModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

interface TimelineEntry {
  id: string;
  occurredAt: string;
  kind: 'OBSERVED_FACT' | 'AUDIT_RECORD' | 'LINKED_ALERT' | 'EVIDENCE_ARTIFACT';
  title: string;
  detail: string;
  actor: string | null;
}

export function createTimeMachineRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/:incidentId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.EVIDENCE_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const incident = await IncidentModel.findOne({
        _id: req.params.incidentId,
        organizationId: orgId,
      }).lean();

      if (!incident) {
        throw AppError.notFound('Incident not found in this organization');
      }

      const rawAsOf = typeof req.query.asOf === 'string' ? req.query.asOf : '';
      const asOfDate = rawAsOf ? new Date(rawAsOf) : new Date();
      if (Number.isNaN(asOfDate.getTime())) {
        throw AppError.validation('Invalid asOf ISO timestamp');
      }

      const [audits, linkedAlerts, evidence] = await Promise.all([
        AuditLogModel.find({
          organizationId: orgId,
          resourceId: incident._id.toString(),
          occurredAt: { $lte: asOfDate },
        })
          .sort({ occurredAt: 1 })
          .lean(),
        AlertModel.find({
          organizationId: orgId,
          linkedIncidentId: incident._id,
          lastSeenAt: { $lte: asOfDate },
        })
          .sort({ lastSeenAt: 1 })
          .lean(),
        EvidenceModel.find({
          organizationId: orgId,
          collectedAt: { $lte: asOfDate },
        })
          .sort({ collectedAt: 1 })
          .limit(20)
          .lean(),
      ]);

      const timeline: TimelineEntry[] = [];

      if (new Date(incident.createdAt) <= asOfDate) {
        timeline.push({
          id: `inc-created-${incident._id.toString()}`,
          occurredAt: new Date(incident.createdAt).toISOString(),
          kind: 'OBSERVED_FACT',
          title: `Incident ${incident.incidentCode} opened`,
          detail: `${incident.title} (severity ${incident.severity})`,
          actor: incident.ownerName,
        });
      }

      for (const a of audits) {
        timeline.push({
          id: `aud-${a._id.toString()}`,
          occurredAt: new Date(a.occurredAt).toISOString(),
          kind: 'AUDIT_RECORD',
          title: a.action,
          detail: `Outcome: ${a.outcome} · Request: ${a.requestId.slice(0, 12)}`,
          actor: a.actorId,
        });
      }

      for (const al of linkedAlerts) {
        timeline.push({
          id: `alt-${al._id.toString()}`,
          occurredAt: new Date(al.lastSeenAt).toISOString(),
          kind: 'LINKED_ALERT',
          title: `Alert ${al.alertCode} linked`,
          detail: `${al.title} (risk ${al.riskScore})`,
          actor: al.assigneeName,
        });
      }

      for (const ev of evidence) {
        timeline.push({
          id: `evd-${ev._id.toString()}`,
          occurredAt: new Date(ev.collectedAt).toISOString(),
          kind: 'EVIDENCE_ARTIFACT',
          title: `Evidence ${ev.evidenceCode} captured`,
          detail: `${ev.title} · SHA-256 ${ev.sha256Digest.slice(0, 12)}…`,
          actor: ev.source,
        });
      }

      timeline.sort(
        (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime(),
      );

      sendSuccess(res, {
        incident: {
          id: incident._id.toString(),
          incidentCode: incident.incidentCode,
          title: incident.title,
          severity: incident.severity,
          currentStatus: incident.status,
          createdAt: incident.createdAt,
        },
        asOf: asOfDate.toISOString(),
        timeline,
      });
    }),
  );

  return router;
}
