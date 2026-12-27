import { Router, type Request, type RequestHandler } from 'express';
import { EvidenceModel, requireTenantObjectId } from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { sha256Hash } from '@cybershield/security';
import { createEvidenceSchema } from '@cybershield/validation';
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

export function createEvidenceRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.EVIDENCE_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const rows = await EvidenceModel.find({ organizationId: orgId })
        .sort({ collectedAt: -1 })
        .lean();
      sendSuccess(
        res,
        rows.map((e) => ({
          id: e._id.toString(),
          evidenceCode: e.evidenceCode,
          title: e.title,
          source: e.source,
          sha256Digest: e.sha256Digest,
          sizeBytes: e.sizeBytes,
          legalHold: e.legalHold,
          collectedAt: e.collectedAt,
        })),
      );
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_CREATE),
    validateBody(createEvidenceSchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const count = await EvidenceModel.countDocuments({ organizationId: orgId });
      const digest = sha256Hash(req.body.content);
      const sizeBytes = Buffer.byteLength(req.body.content, 'utf8');

      const created = await EvidenceModel.create({
        organizationId: orgId,
        evidenceCode: `EVD-${3001 + count}`,
        title: req.body.title,
        source: req.body.source,
        sha256Digest: digest,
        sizeBytes,
        legalHold: Boolean(req.body.legalHold),
        collectedBy: req.principal!.userId,
        collectedAt: new Date(),
      });

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: 'evidence.collected',
        resourceType: 'Evidence',
        resourceId: created._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
        metadata: { evidenceCode: created.evidenceCode, sha256Digest: digest },
      });

      sendSuccess(
        res,
        {
          id: created._id.toString(),
          evidenceCode: created.evidenceCode,
          sha256Digest: digest,
        },
        201,
      );
    }),
  );

  router.patch(
    '/:evidenceId/hold',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.INCIDENTS_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const doc = await EvidenceModel.findOne({
        _id: req.params.evidenceId,
        organizationId: orgId,
      });
      if (!doc) throw AppError.notFound('Evidence record not found');
      doc.legalHold = !doc.legalHold;
      await doc.save();

      await recordAuditEvent({
        organizationId: req.tenant!.organizationId,
        actorId: req.principal!.userId,
        actorType: 'USER',
        action: doc.legalHold ? 'evidence.legal_hold_enabled' : 'evidence.legal_hold_released',
        resourceType: 'Evidence',
        resourceId: doc._id.toString(),
        outcome: 'SUCCESS',
        ...meta(req),
      });

      sendSuccess(res, { id: doc._id.toString(), legalHold: doc.legalHold });
    }),
  );

  return router;
}
