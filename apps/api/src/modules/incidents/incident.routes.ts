import { Router, type Request, type RequestHandler } from 'express';
import { PERMISSIONS } from '@cybershield/permissions';
import {
  createIncidentSchema,
  incidentQuerySchema,
  updateIncidentSchema,
  type IncidentQuery,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import {
  createIncident,
  getIncidentById,
  listIncidents,
  updateIncident,
} from './incident.service';

function extractMeta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createIncidentRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    validateQuery(incidentQuerySchema),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as IncidentQuery;
      const result = await listIncidents(req.tenant!.organizationId, query);
      sendSuccess(res, { items: result.items, summary: result.summary }, 200, {
        pagination: result.pagination,
      });
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_CREATE),
    validateBody(createIncidentSchema),
    asyncHandler(async (req, res) => {
      const created = await createIncident(
        req.tenant!.organizationId,
        req.principal!.userId,
        req.body,
        extractMeta(req),
      );
      sendSuccess(res, created, 201);
    }),
  );

  router.get(
    '/:incidentId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ALERTS_READ),
    asyncHandler(async (req, res) => {
      const item = await getIncidentById(
        req.tenant!.organizationId,
        String(req.params.incidentId),
      );
      sendSuccess(res, item);
    }),
  );

  router.patch(
    '/:incidentId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_MANAGE),
    validateBody(updateIncidentSchema),
    asyncHandler(async (req, res) => {
      const updated = await updateIncident(
        req.tenant!.organizationId,
        String(req.params.incidentId),
        req.principal!.userId,
        req.body,
        extractMeta(req),
      );
      sendSuccess(res, updated);
    }),
  );

  return router;
}
