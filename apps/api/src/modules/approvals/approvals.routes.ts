import { Router, type RequestHandler } from 'express';
import { ApprovalRequestModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { approvalDecisionSchema, createApprovalSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { recordAuditEvent } from '../audit/audit.service';

export function createApprovalsRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await ApprovalRequestModel.find({ organizationId: orgId })
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((a) => ({
          id: a._id.toString(),
          title: a.title,
          actionType: a.actionType,
          targetScope: a.targetScope,
          reason: a.reason,
          status: a.status,
          requestedBy: a.requestedBy,
          decidedBy: a.decidedBy,
          createdAt: a.createdAt,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_CREATE),
    validateBody(createApprovalSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const created = await ApprovalRequestModel.create({
        organizationId: orgId,
        ...req.body,
        requestedBy: req.principal!.email,
      });
      sendSuccess(res, { id: created._id.toString() }, 201);
    }),
  );
  router.post(
    '/:approvalId/decision',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUTOMATION_APPROVE),
    validateBody(approvalDecisionSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const doc = await ApprovalRequestModel.findOne({
        _id: req.params.approvalId,
        organizationId: orgId,
      });
      if (!doc) throw AppError.notFound('Approval request not found');
      if (doc.status !== 'PENDING') throw AppError.conflict('Decision has already been recorded');
      doc.status = req.body.decision;
      doc.decisionNote = req.body.note ?? '';
      doc.decidedBy = req.principal!.email;
      doc.decidedAt = new Date();
      await doc.save();
      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: req.body.decision === 'APPROVED' ? 'approval.approved' : 'approval.denied',
        resourceType: 'ApprovalRequest',
        resourceId: doc._id.toString(),
        requestId: req.requestId,
        outcome: 'SUCCESS',
      });
      sendSuccess(res, { id: doc._id.toString(), status: doc.status });
    }),
  );
  return router;
}
