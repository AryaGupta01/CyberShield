import { Router, type Request, type RequestHandler } from 'express';
import { PERMISSIONS } from '@cybershield/permissions';
import { createReplayRunSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { computeDebtRadar, executeReplayRun, listReplayRuns } from './replay-lab.service';

function extractMeta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createReplayLabRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/runs',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const runs = await listReplayRuns(req.tenant!.organizationId);
      sendSuccess(res, runs);
    }),
  );

  router.post(
    '/runs',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.RULES_CREATE),
    validateBody(createReplayRunSchema),
    asyncHandler(async (req, res) => {
      const result = await executeReplayRun(
        req.tenant!.organizationId,
        req.principal!.userId,
        req.principal!.email,
        req.body,
        extractMeta(req),
      );
      sendSuccess(res, result, 201);
    }),
  );

  router.get(
    '/debt-radar',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const radar = await computeDebtRadar(req.tenant!.organizationId);
      sendSuccess(res, radar);
    }),
  );

  return router;
}
