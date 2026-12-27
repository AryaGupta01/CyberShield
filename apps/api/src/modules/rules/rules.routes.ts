import { Router, type Request, type RequestHandler } from 'express';
import { DetectionRuleModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import {
  createRuleSchema,
  ruleQuerySchema,
  updateRuleSchema,
  type RuleQuery,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { recordAuditEvent } from '../audit/audit.service';

function meta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createRulesRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    validateQuery(ruleQuerySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const query = req.query as unknown as RuleQuery;
      const filter: Record<string, unknown> = { organizationId: orgId };
      if (query.status) filter.status = query.status;
      if (query.severity) filter.severity = query.severity;

      const rows = await DetectionRuleModel.find(filter).sort({ updatedAt: -1 }).lean();
      sendSuccess(
        res,
        rows.map((r) => ({
          id: r._id.toString(),
          ruleCode: r.ruleCode,
          name: r.name,
          description: r.description,
          severity: r.severity,
          status: r.status,
          conditionField: r.conditionField,
          conditionOperator: r.conditionOperator,
          conditionValue: r.conditionValue,
          version: r.version,
          hitCount: r.hitCount,
          updatedAt: r.updatedAt,
        })),
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.RULES_CREATE),
    validateBody(createRuleSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const count = await DetectionRuleModel.countDocuments({ organizationId: orgId });
      const created = await DetectionRuleModel.create({
        organizationId: orgId,
        ruleCode: `RULE-${101 + count}`,
        name: req.body.name,
        description: req.body.description ?? '',
        severity: req.body.severity,
        status: 'DRAFT',
        conditionField: req.body.conditionField,
        conditionOperator: req.body.conditionOperator,
        conditionValue: req.body.conditionValue,
        version: 1,
        createdBy: req.principal!.userId,
      });

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'rule.created',
        resourceType: 'DetectionRule',
        resourceId: created._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { ruleCode: created.ruleCode },
      });

      sendSuccess(res, { id: created._id.toString(), ruleCode: created.ruleCode }, 201);
    }),
  );

  router.patch(
    '/:ruleId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.RULES_CREATE),
    validateBody(updateRuleSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await DetectionRuleModel.findOneAndUpdate(
        { _id: req.params.ruleId, organizationId: orgId },
        { $set: req.body },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Detection rule not found');
      sendSuccess(res, { id: updated._id.toString(), status: updated.status });
    }),
  );

  router.post(
    '/:ruleId/publish',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.RULES_PUBLISH),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await DetectionRuleModel.findOneAndUpdate(
        { _id: req.params.ruleId, organizationId: orgId },
        { $set: { status: 'ENABLED' }, $inc: { version: 1 } },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Detection rule not found');

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'rule.published',
        resourceType: 'DetectionRule',
        resourceId: updated._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { version: updated.version },
      });

      sendSuccess(res, {
        id: updated._id.toString(),
        status: updated.status,
        version: updated.version,
      });
    }),
  );

  return router;
}
