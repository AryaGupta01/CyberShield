import crypto from 'crypto';
import {
  InvitationModel,
  MembershipModel,
  OrganizationModel,
  OutboxEventModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { ROLE_KEYS, getRoleDefinition, resolvePermissionsForRoles } from '@cybershield/permissions';
import { generateOpaqueToken, sha256Hash } from '@cybershield/security';
import { FOUNDATION_EVENTS } from '@cybershield/types';
import type {
  CreateOrganizationRequest,
  InviteMemberRequest,
  UpdateOrganizationRequest,
} from '@cybershield/validation';
import { AppError } from '../../lib/errors';
import { recordAuditEvent } from '../audit/audit.service';

interface RequestMeta {
  requestId: string;
  ipAddress: string;
  userAgent: string;
}

function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'org'}-${crypto.randomBytes(3).toString('hex')}`;
}

export async function listUserOrganizations(userId: string) {
  const memberships = await MembershipModel.find({
    userId,
    status: 'ACTIVE',
  })
    .populate<{
      organizationId: {
        _id: { toString(): string };
        name: string;
        slug: string;
        status: string;
        dataRegion: string;
        retentionDays: number;
        createdAt: Date;
      };
    }>('organizationId')
    .lean();

  return memberships
    .filter((m) => m.organizationId && typeof m.organizationId === 'object')
    .map((m) => ({
      id: m.organizationId._id.toString(),
      name: m.organizationId.name,
      slug: m.organizationId.slug,
      status: m.organizationId.status,
      dataRegion: m.organizationId.dataRegion,
      retentionDays: m.organizationId.retentionDays,
      roleKeys: m.roleKeys,
      permissions: resolvePermissionsForRoles(m.roleKeys),
      createdAt: m.organizationId.createdAt,
    }));
}

export async function createOrganization(
  userId: string,
  input: CreateOrganizationRequest,
  meta: RequestMeta,
) {
  const slug = input.slug ?? generateSlug(input.name);
  const existing = await OrganizationModel.findOne({ slug }).lean();
  if (existing) {
    throw AppError.conflict('Organization slug is already in use');
  }

  const org = await OrganizationModel.create({
    name: input.name,
    slug,
    status: 'ACTIVE',
    dataRegion: input.dataRegion,
    retentionDays: input.retentionDays,
    storageMode: 'SHARED',
    createdBy: userId,
  });

  await MembershipModel.create({
    organizationId: org._id,
    userId,
    roleKeys: [ROLE_KEYS.ORGANIZATION_OWNER],
    status: 'ACTIVE',
    joinedAt: new Date(),
  });

  await OutboxEventModel.create({
    eventId: crypto.randomUUID(),
    eventType: FOUNDATION_EVENTS.ORGANIZATION_CREATED,
    eventVersion: '1.0',
    organizationId: org._id,
    correlationId: meta.requestId,
    actorId: userId,
    payload: { name: org.name, slug: org.slug },
    status: 'PENDING',
    occurredAt: new Date(),
  });

  await recordAuditEvent({
    organizationId: org._id.toString(),
    actorId: userId,
    actorType: 'USER',
    action: 'organization.created',
    resourceType: 'Organization',
    resourceId: org._id.toString(),
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    status: org.status,
    dataRegion: org.dataRegion,
    retentionDays: org.retentionDays,
    createdAt: org.createdAt,
  };
}

export async function getOrganizationById(organizationId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const org = await OrganizationModel.findById(orgObjectId).lean();
  if (!org) {
    throw AppError.notFound('Organization not found');
  }
  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    status: org.status,
    dataRegion: org.dataRegion,
    retentionDays: org.retentionDays,
    storageMode: org.storageMode,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}

export async function updateOrganization(
  organizationId: string,
  userId: string,
  input: UpdateOrganizationRequest,
  meta: RequestMeta,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const updated = await OrganizationModel.findByIdAndUpdate(
    orgObjectId,
    { $set: input },
    { new: true, runValidators: true },
  ).lean();

  if (!updated) {
    throw AppError.notFound('Organization not found');
  }

  await recordAuditEvent({
    organizationId,
    actorId: userId,
    actorType: 'USER',
    action: 'organization.updated',
    resourceType: 'Organization',
    resourceId: organizationId,
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { updatedFields: Object.keys(input) },
  });

  return {
    id: updated._id.toString(),
    name: updated.name,
    slug: updated.slug,
    status: updated.status,
    dataRegion: updated.dataRegion,
    retentionDays: updated.retentionDays,
    updatedAt: updated.updatedAt,
  };
}

export async function listOrganizationMembers(organizationId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const members = await MembershipModel.find({
    organizationId: orgObjectId,
    status: { $ne: 'REMOVED' },
  })
    .populate<{ userId: { _id: { toString(): string }; email: string; fullName: string; status: string } }>(
      'userId',
      'email fullName status',
    )
    .lean();

  return members.map((m) => ({
    membershipId: m._id.toString(),
    userId: m.userId._id.toString(),
    email: m.userId.email,
    fullName: m.userId.fullName,
    userStatus: m.userId.status,
    roleKeys: m.roleKeys,
    status: m.status,
    joinedAt: m.joinedAt,
  }));
}

export async function inviteMember(
  organizationId: string,
  actorId: string,
  input: InviteMemberRequest,
  meta: RequestMeta,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  const roleDef = getRoleDefinition(input.roleKey);
  if (!roleDef || roleDef.scope !== 'ORGANIZATION') {
    throw AppError.validation('Invalid organization role key');
  }

  const rawToken = generateOpaqueToken(32);
  const invitation = await InvitationModel.create({
    organizationId: orgObjectId,
    email: input.email,
    roleKey: input.roleKey,
    tokenHash: sha256Hash(rawToken),
    invitedBy: actorId,
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 7 * 86400 * 1000),
  });

  await recordAuditEvent({
    organizationId,
    actorId,
    actorType: 'USER',
    action: 'member.invited',
    resourceType: 'Invitation',
    resourceId: invitation._id.toString(),
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { email: input.email, roleKey: input.roleKey },
  });

  return {
    id: invitation._id.toString(),
    email: invitation.email,
    roleKey: invitation.roleKey,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
  };
}

