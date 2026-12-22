import crypto from 'crypto';
import { AuditLogModel, requireTenantObjectId } from '@cybershield/database';
import type { ActorType, AuditOutcome } from '@cybershield/types';
import type { AuditQuery } from '@cybershield/validation';

export interface RecordAuditParams {
  organizationId: string | null;
  actorId: string | null;
  actorType: ActorType;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  requestId: string;
  outcome: AuditOutcome;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

const REDACTED_METADATA_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'apikey',
  'secret',
  'privatekey',
  'authorization',
  'cookie',
]);

function sanitizeMetadata(meta: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_METADATA_KEYS.has(key.toLowerCase())) {
      output[key] = '[REDACTED]';
    } else {
      output[key] = value;
    }
  }
  return output;
}

export async function recordAuditEvent(params: RecordAuditParams): Promise<void> {
  await AuditLogModel.create({
    eventId: crypto.randomUUID(),
    organizationId: params.organizationId ? requireTenantObjectId(params.organizationId) : null,
    actorId: params.actorId,
    actorType: params.actorType,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    requestId: params.requestId,
    outcome: params.outcome,
    ipAddress: params.ipAddress ?? '',
    userAgent: params.userAgent ?? '',
    metadata: sanitizeMetadata(params.metadata ?? {}),
    occurredAt: new Date(),
  });
}

export async function listOrganizationAuditLogs(organizationId: string, query: AuditQuery) {
  const orgId = requireTenantObjectId(organizationId);
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (query.action) filter.action = query.action;
  if (query.outcome) filter.outcome = query.outcome;
  if (query.resourceType) filter.resourceType = query.resourceType;

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ occurredAt: sortDir })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items: items.map((doc) => ({
      id: doc._id.toString(),
      eventId: doc.eventId,
      organizationId: doc.organizationId?.toString() ?? null,
      actorId: doc.actorId,
      actorType: doc.actorType,
      action: doc.action,
      resourceType: doc.resourceType,
      resourceId: doc.resourceId,
      requestId: doc.requestId,
      outcome: doc.outcome,
      metadata: doc.metadata,
      occurredAt: doc.occurredAt,
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

