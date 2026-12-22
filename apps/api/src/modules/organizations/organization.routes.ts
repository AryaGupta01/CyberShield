import { Router, type Request, type RequestHandler } from 'express';
import { PERMISSIONS } from '@cybershield/permissions';
import {
  createOrganizationSchema,
  inviteMemberSchema,
  updateOrganizationSchema,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  createOrganization,
  getOrganizationById,
  inviteMember,
  listOrganizationMembers,
  listUserOrganizations,
  updateOrganization,
} from './organization.service';

function extractMeta(req: Request) {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

export function createOrganizationRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const items = await listUserOrganizations(req.principal!.userId);
      sendSuccess(res, items);
    }),
  );

  router.post(
    '/',
    requireAuth,
    validateBody(createOrganizationSchema),
    asyncHandler(async (req, res) => {
      const org = await createOrganization(req.principal!.userId, req.body, extractMeta(req));
      sendSuccess(res, org, 201);
    }),
  );

  router.get(
    '/:organizationId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const org = await getOrganizationById(req.tenant!.organizationId);
      sendSuccess(res, org);
    }),
  );

  router.patch(
    '/:organizationId',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_UPDATE),
    validateBody(updateOrganizationSchema),
    asyncHandler(async (req, res) => {
      const org = await updateOrganization(
        req.tenant!.organizationId,
        req.principal!.userId,
        req.body,
        extractMeta(req),
      );
      sendSuccess(res, org);
    }),
  );

  router.get(
    '/:organizationId/members',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const members = await listOrganizationMembers(req.tenant!.organizationId);
      sendSuccess(res, members);
    }),
  );

  router.post(
    '/:organizationId/invitations',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.MEMBERS_INVITE),
    validateBody(inviteMemberSchema),
    asyncHandler(async (req, res) => {
      const invitation = await inviteMember(
        req.tenant!.organizationId,
        req.principal!.userId,
        req.body,
        extractMeta(req),
      );
      sendSuccess(res, invitation, 201);
    }),
  );

  return router;
}

