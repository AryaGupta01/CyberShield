import crypto from 'crypto';
import { Router, type RequestHandler } from 'express';
import {
  AlertModel,
  DataSourceModel,
  DetectionRuleModel,
  SecurityEventModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { sha256Hash } from '@cybershield/security';
import {
  eventQuerySchema,
  ingestEventSchema,
  type EventQuery,
  type IngestEventRequest,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { ruleMatchesEvent } from '../rules/rule-matcher';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export type OrgEventEmitter = (organizationId: string, event: string, payload: unknown) => void;

export function createEventsRouter(
  requireAuth: RequestHandler,
  emitToOrg?: OrgEventEmitter,
): Router {
  const router = Router();

  // Log Explorer (tenant-isolated)
  router.get(
    '/',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.LOGS_READ),
    validateQuery(eventQuerySchema),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const query = req.query as unknown as EventQuery;
      const filter: Record<string, unknown> = { organizationId: orgId };
      if (query.severity) filter.severity = query.severity;
      if (query.category) filter.category = query.category;
      if (query.sourceId) filter.sourceId = query.sourceId;
      if (query.search) {
        const trimmed = query.search.trim();
        // Use MongoDB tenant-scoped indexed search fallback (IP substrings use anchored-safe regex)
        const looksLikePartialIpOrToken = /^[\d.:a-fA-F-]+$/.test(trimmed) || trimmed.length < 3;
        if (looksLikePartialIpOrToken) {
          const regex = new RegExp(escapeRegex(trimmed), 'i');
          filter.$or = [
            { action: regex },
            { message: regex },
            { actorId: regex },
            { sourceIp: regex },
          ];
        } else {
          filter.$text = { $search: trimmed };
        }
      }

      const skip = (query.page - 1) * query.limit;
      const [rows, total] = await Promise.all([
        SecurityEventModel.find(filter)
          .sort({ eventTime: query.sortOrder === 'asc' ? 1 : -1 })
          .skip(skip)
          .limit(query.limit)
          .lean(),
        SecurityEventModel.countDocuments(filter),
      ]);

      res.setHeader('X-Search-Backend', 'mongodb-indexed');
      sendSuccess(
        res,
        rows.map((e) => ({
          id: e._id.toString(),
          eventId: e.eventId,
          sourceId: e.sourceId?.toString() ?? null,
          category: e.category,
          action: e.action,
          outcome: e.outcome,
          severity: e.severity,
          actorId: e.actorId,
          sourceIp: e.sourceIp,
          destinationIp: e.destinationIp,
          message: e.message,
          attributes: e.attributes,
          eventTime: e.eventTime,
          receivedAt: e.receivedAt,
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

  // Authenticated operator or source API-key ingestion
  router.post(
    '/ingest',
    validateBody(ingestEventSchema),
    asyncHandler(async (req, res) => {
      const apiKeyHeader = req.header('x-api-key');
      let organizationId: string | undefined;
      let sourceId: string | null = null;

      if (apiKeyHeader) {
        const keyHash = sha256Hash(apiKeyHeader.trim());
        const source = await DataSourceModel.findOne({ keyHash, status: 'ACTIVE' }).lean();
        if (!source) {
          throw AppError.unauthorized('Invalid or revoked source API key');
        }
        organizationId = source.organizationId.toString();
        sourceId = source._id.toString();
      } else {
        throw AppError.unauthorized('Source x-api-key header is required for ingestion');
      }

      const body = req.body as IngestEventRequest;
      const orgObjectId = requireTenantObjectId(organizationId);
      const eventId = body.eventId ?? crypto.randomUUID();
      const now = new Date();
      const eventTime = body.eventTime ? new Date(body.eventTime) : now;

      // Idempotent insert via unique (organizationId, sourceId, eventId)
      let eventDoc;
      try {
        eventDoc = await SecurityEventModel.create({
          organizationId: orgObjectId,
          sourceId,
          eventId,
          category: body.category,
          action: body.action,
          outcome: body.outcome,
          severity: body.severity,
          actorId: body.actorId ?? null,
          sourceIp: body.sourceIp ?? null,
          destinationIp: body.destinationIp ?? null,
          message: body.message ?? '',
          attributes: body.attributes ?? {},
          eventTime,
          receivedAt: now,
        });
      } catch (err) {
        const code = (err as { code?: number })?.code;
        if (code === 11000) {
          sendSuccess(res, { accepted: true, duplicate: true, eventId }, 202);
          return;
        }
        throw err;
      }

      if (sourceId) {
        await DataSourceModel.updateOne(
          { _id: sourceId },
          { $set: { lastHeartbeatAt: now }, $inc: { eventsIngestedCount: 1 } },
        );
      }

      // Real detection evaluation against ENABLED rules in this organization
      const enabledRules = await DetectionRuleModel.find({
        organizationId: orgObjectId,
        status: 'ENABLED',
      }).lean();

      const eventFlat: Record<string, unknown> = {
        category: body.category,
        action: body.action,
        outcome: body.outcome,
        severity: body.severity,
        actorId: body.actorId,
        sourceIp: body.sourceIp,
        message: body.message,
      };

      let alertsTriggered = 0;
      for (const rule of enabledRules) {
        if (ruleMatchesEvent(rule, eventFlat)) {
          const count = await AlertModel.countDocuments({ organizationId: orgObjectId });
          await AlertModel.create({
            organizationId: orgObjectId,
            alertCode: `ALT-${2001 + count}`,
            ruleId: rule._id,
            title: `${rule.name} (${body.action})`,
            severity: rule.severity,
            status: 'OPEN',
            riskScore:
              rule.severity === 'CRITICAL'
                ? 95
                : rule.severity === 'HIGH'
                  ? 80
                  : rule.severity === 'MEDIUM'
                    ? 55
                    : 30,
            sourceIp: body.sourceIp ?? null,
            eventCount: 1,
            lastSeenAt: now,
          });
          await DetectionRuleModel.updateOne({ _id: rule._id }, { $inc: { hitCount: 1 } });
          alertsTriggered += 1;
        }
      }

      emitToOrg?.(organizationId, 'security-event.received', {
        id: eventDoc._id.toString(),
        eventId,
        category: body.category,
        action: body.action,
        outcome: body.outcome,
        severity: body.severity,
        sourceIp: body.sourceIp ?? null,
        message: body.message ?? '',
        eventTime: eventTime.toISOString(),
      });

      sendSuccess(
        res,
        {
          accepted: true,
          duplicate: false,
          id: eventDoc._id.toString(),
          eventId,
          alertsTriggered,
        },
        202,
      );
    }),
  );

  return router;
}
