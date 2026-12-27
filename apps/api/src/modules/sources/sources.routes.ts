import { Router, type Request, type RequestHandler } from 'express';
import { DataSourceModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { generateApiKey } from '@cybershield/security';
import { createDataSourceSchema } from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { recordAuditEvent } from '../audit/audit.service';

function meta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createSourcesRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await DataSourceModel.find({ organizationId: orgId })
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((s) => ({
          id: s._id.toString(),
          name: s.name,
          type: s.type,
          description: s.description,
          status: s.status,
          keyPrefix: s.keyPrefix,
          lastHeartbeatAt: s.lastHeartbeatAt,
          eventsIngestedCount: s.eventsIngestedCount,
          createdAt: s.createdAt,
        })),
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.SOURCES_CREATE),
    validateBody(createDataSourceSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const generated = generateApiKey('cs_src');
      const created = await DataSourceModel.create({
        organizationId: orgId,
        name: req.body.name,
        type: req.body.type,
        description: req.body.description ?? '',
        status: 'ACTIVE',
        keyPrefix: generated.prefix,
        keyHash: generated.keyHash,
        createdBy: req.principal!.userId,
      });

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'source.created',
        resourceType: 'DataSource',
        resourceId: created._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { name: created.name, type: created.type },
      });

      sendSuccess(
        res,
        {
          id: created._id.toString(),
          name: created.name,
          type: created.type,
          status: created.status,
          keyPrefix: created.keyPrefix,
          apiKey: generated.rawKey, // Shown once only; only SHA-256 hash stored at rest
        },
        201,
      );
    }),
  );

  router.post(
    '/:sourceId/rotate-key',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.SOURCES_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const generated = generateApiKey('cs_src');
      const updated = await DataSourceModel.findOneAndUpdate(
        { _id: req.params.sourceId, organizationId: orgId },
        { $set: { keyPrefix: generated.prefix, keyHash: generated.keyHash, status: 'ACTIVE' } },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Data source not found');

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'source.key_rotated',
        resourceType: 'DataSource',
        resourceId: updated._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
      });

      sendSuccess(res, {
        id: updated._id.toString(),
        keyPrefix: generated.prefix,
        apiKey: generated.rawKey,
      });
    }),
  );

  router.post(
    '/:sourceId/revoke',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.SOURCES_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await DataSourceModel.findOneAndUpdate(
        { _id: req.params.sourceId, organizationId: orgId },
        { $set: { status: 'REVOKED' } },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('Data source not found');

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'source.revoked',
        resourceType: 'DataSource',
        resourceId: updated._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
      });

      sendSuccess(res, { id: updated._id.toString(), status: updated.status });
    }),
  );

  return router;
}
