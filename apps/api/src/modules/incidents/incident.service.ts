import { IncidentModel, UserModel, requireTenantObjectId } from '@cybershield/database';
import type {
  CreateIncidentRequest,
  IncidentQuery,
  UpdateIncidentRequest,
} from '@cybershield/validation';
import { AppError } from '../../lib/errors';
import { recordAuditEvent } from '../audit/audit.service';

interface RequestMeta {
  requestId: string;
  ipAddress: string;
  userAgent: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapIncidentDto(doc: {
  _id: { toString(): string };
  organizationId: { toString(): string };
  incidentCode: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  ownerId: { toString(): string } | null;
  ownerName: string | null;
  slaDueAt: Date | null;
  createdBy: { toString(): string };
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: doc._id.toString(),
    organizationId: doc.organizationId.toString(),
    incidentCode: doc.incidentCode,
    title: doc.title,
    description: doc.description,
    severity: doc.severity,
    status: doc.status,
    ownerId: doc.ownerId?.toString() ?? null,
    ownerName: doc.ownerName,
    slaDueAt: doc.slaDueAt,
    createdBy: doc.createdBy.toString(),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function listIncidents(organizationId: string, query: IncidentQuery) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const filter: Record<string, unknown> = { organizationId: orgObjectId };

  if (query.status) filter.status = query.status;
  if (query.severity) filter.severity = query.severity;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { incidentCode: regex }];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [items, total, openCount] = await Promise.all([
    IncidentModel.find(filter)
      .sort({ updatedAt: sortDir })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    IncidentModel.countDocuments(filter),
    IncidentModel.countDocuments({
      organizationId: orgObjectId,
      status: { $nin: ['CLOSED', 'RECOVERED'] },
    }),
  ]);

  return {
    items: items.map(mapIncidentDto),
    summary: { openCount },
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getIncidentById(organizationId: string, incidentId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const doc = await IncidentModel.findOne({ _id: incidentId, organizationId: orgObjectId }).lean();
  if (!doc) {
    throw AppError.notFound('Incident not found');
  }
  return mapIncidentDto(doc);
}

export async function createIncident(
  organizationId: string,
  userId: string,
  input: CreateIncidentRequest,
  meta: RequestMeta,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const count = await IncidentModel.countDocuments({ organizationId: orgObjectId });
  const incidentCode = `INC-${1001 + count}`;

  const creator = await UserModel.findById(userId).select('fullName').lean();
  const slaDueAt = new Date(Date.now() + (input.slaHours ?? 24) * 3600 * 1000);

  const created = await IncidentModel.create({
    organizationId: orgObjectId,
    incidentCode,
    title: input.title,
    description: input.description ?? '',
    severity: input.severity,
    status: input.status ?? 'OPEN',
    ownerId: userId,
    ownerName: creator?.fullName ?? null,
    slaDueAt,
    createdBy: userId,
  });

  await recordAuditEvent({
    organizationId,
    actorId: userId,
    actorType: 'USER',
    action: 'incident.created',
    resourceType: 'Incident',
    resourceId: created._id.toString(),
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { incidentCode, severity: input.severity },
  });

  return mapIncidentDto(created);
}

export async function updateIncident(
  organizationId: string,
  incidentId: string,
  userId: string,
  input: UpdateIncidentRequest,
  meta: RequestMeta,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const updated = await IncidentModel.findOneAndUpdate(
    { _id: incidentId, organizationId: orgObjectId },
    { $set: input },
    { new: true, runValidators: true },
  ).lean();

  if (!updated) {
    throw AppError.notFound('Incident not found');
  }

  await recordAuditEvent({
    organizationId,
    actorId: userId,
    actorType: 'USER',
    action: 'incident.updated',
    resourceType: 'Incident',
    resourceId: incidentId,
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { updatedFields: Object.keys(input), status: updated.status },
  });

  return mapIncidentDto(updated);
}
