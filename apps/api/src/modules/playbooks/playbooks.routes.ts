import { Router, type RequestHandler } from 'express';
import {
  ApprovalRequestModel,
  PlaybookModel,
  PlaybookRunModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { createPlaybookSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { recordAuditEvent } from '../audit/audit.service';

export function createPlaybooksRouter(requireAuth: RequestHandler): Router {
  const router = Router();
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await PlaybookModel.find({ organizationId: orgId })
        .sort({ updatedAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((p) => ({
          id: p._id.toString(),
          name: p.name,
          description: p.description,
          trigger: p.trigger,
          actionType: p.actionType,
          mode: p.mode,
          enabled: p.enabled,
          runCount: p.runCount,
        })),
      );
    }),
  );
  router.get(
    '/runs',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await PlaybookRunModel.find({ organizationId: orgId })
        .sort({ startedAt: -1 })
        .limit(50)
        .lean();
      sendSuccess(
        res,
        rows.map((r) => ({
          id: r._id.toString(),
          playbookName: r.playbookName,
          mode: r.mode,
          status: r.status,
          triggeredBy: r.triggeredBy,
          summary: r.summary,
          startedAt: r.startedAt,
        })),
      );
    }),
  );
  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUTOMATION_EXECUTE),
    validateBody(createPlaybookSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const created = await PlaybookModel.create({ organizationId: orgId, ...req.body });
      sendSuccess(res, { id: created._id.toString() }, 201);
    }),
  );
  router.post(
    '/:playbookId/run',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUTOMATION_EXECUTE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const playbook = await PlaybookModel.findOne({
        _id: req.params.playbookId,
        organizationId: orgId,
      });
      if (!playbook) throw AppError.notFound('Playbook not found');

      const requiresApproval = playbook.mode === 'APPROVAL_REQUIRED';
      const run = await PlaybookRunModel.create({
        organizationId: orgId,
        playbookId: playbook._id,
        playbookName: playbook.name,
        mode: playbook.mode,
        status: requiresApproval ? 'AWAITING_APPROVAL' : 'SIMULATED',
        triggeredBy: req.principal!.email,
        summary: requiresApproval
          ? 'Approval request created; no destructive action executed.'
          : 'Dry-run simulation completed; zero external side effects.',
      });
      if (requiresApproval) {
        await ApprovalRequestModel.create({
          organizationId: orgId,
          title: `Execute playbook: ${playbook.name}`,
          actionType: playbook.actionType,
          targetScope: `Org ${req.tenant!.organizationId}`,
          reason: `Requested via playbook run ${run._id.toString()}`,
          requestedBy: req.principal!.email,
        });
      }
      playbook.runCount += 1;
      await playbook.save();
      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: requiresApproval ? 'playbook.approval_requested' : 'playbook.dry_run_executed',
        resourceType: 'Playbook',
        resourceId: playbook._id.toString(),
        requestId: req.requestId,
        outcome: 'SUCCESS',
      });
      sendSuccess(res, { runId: run._id.toString(), status: run.status }, 202);
    }),
  );
  return router;
}
