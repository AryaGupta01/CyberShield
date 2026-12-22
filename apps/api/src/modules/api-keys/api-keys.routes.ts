import { Router, type Request, type RequestHandler } from 'express';
import { ApiKeyModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { generateApiKey } from '@cybershield/security';
import { createApiKeySchema } from '@cybershield/validation';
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

export function createApiKeysRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.API_KEYS_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await ApiKeyModel.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean();
      sendSuccess(
        res,
        rows.map((k) => ({
          id: k._id.toString(),
          name: k.name,
          prefix: k.prefix,
          scopes: k.scopes,
          revokedAt: k.revokedAt,
          createdAt: k.createdAt,
        })),
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.API_KEYS_MANAGE),
    validateBody(createApiKeySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const generated = generateApiKey('cs_org');
      const created = await ApiKeyModel.create({
        organizationId: orgId,
        name: req.body.name,
        prefix: generated.prefix,
        keyHash: generated.keyHash,
        scopes: req.body.scopes,
        createdBy: req.principal!.userId,
      });

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'api_key.created',
        resourceType: 'ApiKey',
        resourceId: created._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { name: created.name, prefix: created.prefix },
      });

      sendSuccess(
        res,
        {
          id: created._id.toString(),
          name: created.name,
          prefix: created.prefix,
          apiKey: generated.rawKey,
        },
        201,
      );
    }),
  );

  router.post(
    '/:keyId/revoke',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.API_KEYS_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const updated = await ApiKeyModel.findOneAndUpdate(
        { _id: req.params.keyId, organizationId: orgId },
        { $set: { revokedAt: new Date() } },
        { new: true },
      ).lean();
      if (!updated) throw AppError.notFound('API key not found');

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'api_key.revoked',
        resourceType: 'ApiKey',
        resourceId: updated._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
      });

      sendSuccess(res, { id: updated._id.toString(), revokedAt: updated.revokedAt });
    }),
  );

  return router;
}
