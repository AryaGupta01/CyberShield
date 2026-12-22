import { Router, type Request, type RequestHandler } from 'express';
import { AlertModel, IncidentModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import {
  alertQuerySchema,
  createAlertSchema,
  updateAlertSchema,
  type AlertQuery,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { recordAuditEvent } from '../audit/audit.service';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function meta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createAlertsRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    validateQuery(alertQuerySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const query = req.query as unknown as AlertQuery;
      const filter: Record<string, unknown> = { organizationId: orgId };
      if (query.status) filter.status = query.status;
      if (query.severity) filter.severity = query.severity;
      if (query.search) {
        const regex = new RegExp(escapeRegex(query.search), 'i');
        filter.$or = [{ title: regex }, { alertCode: regex }, { sourceIp: regex }];
      }

      const skip = (query.page - 1) * query.limit;
      const [rows, total] = await Promise.all([
        AlertModel.find(filter)
          .sort({ lastSeenAt: query.sortOrder === 'asc' ? 1 : -1 })
          .skip(skip)
          .limit(query.limit)
          .lean(),
        AlertModel.countDocuments(filter),
      ]);

      sendSuccess(
        res,
        rows.map((a) => ({
          id: a._id.toString(),
          alertCode: a.alertCode,
          title: a.title,
          severity: a.severity,
          status: a.status,
          riskScore: a.riskScore,
          sourceIp: a.sourceIp,
          assigneeName: a.assigneeName,
          linkedIncidentId: a.linkedIncidentId?.toString() ?? null,
          eventCount: a.eventCount,
          lastSeenAt: a.lastSeenAt,
        })),
        200,
        {
          pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / query.limit)),
          },
        },
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_UPDATE),
    validateBody(createAlertSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const count = await AlertModel.countDocuments({ organizationId: orgId });
      const created = await AlertModel.create({
        organizationId: orgId,
        alertCode: `ALT-${2001 + count}`,
        title: req.body.title,
        severity: req.body.severity,
        riskScore: req.body.riskScore,
        sourceIp: req.body.sourceIp ?? null,
        status: 'OPEN',
        lastSeenAt: new Date(),
      });
      sendSuccess(res, { id: created._id.toString(), alertCode: created.alertCode }, 201);
    }),
  );

  router.patch(
    '/:alertId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_UPDATE),
    validateBody(updateAlertSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await AlertModel.findOneAndUpdate(
        { _id: req.params.alertId, organizationId: orgId },
        { $set: req.body },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Alert not found');

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'alert.updated',
        resourceType: 'Alert',
        resourceId: updated._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { status: updated.status },
      });

      sendSuccess(res, { id: updated._id.toString(), status: updated.status });
    }),
  );

  router.post(
    '/:alertId/escalate',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_CREATE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const alert = await AlertModel.findOne({ _id: req.params.alertId, organizationId: orgId });
      if (!alert) throw AppError.notFound('Alert not found');

      const count = await IncidentModel.countDocuments({ organizationId: orgId });
      const incident = await IncidentModel.create({
        organizationId: orgId,
        incidentCode: `INC-${1001 + count}`,
        title: alert.title,
        description: `Escalated from alert ${alert.alertCode} (risk score ${alert.riskScore}).`,
        severity: alert.severity,
        status: 'TRIAGE',
        ownerId: req.principal!.userId,
        slaDueAt: new Date(Date.now() + 24 * 3600 * 1000),
        createdBy: req.principal!.userId,
      });

      alert.linkedIncidentId = incident._id;
      alert.status = 'INVESTIGATING';
      await alert.save();

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'alert.escalated',
        resourceType: 'Alert',
        resourceId: alert._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { incidentCode: incident.incidentCode },
      });

      sendSuccess(
        res,
        {
          alertId: alert._id.toString(),
          incidentId: incident._id.toString(),
          incidentCode: incident.incidentCode,
        },
        201,
      );
    }),
  );

  return router;
}
