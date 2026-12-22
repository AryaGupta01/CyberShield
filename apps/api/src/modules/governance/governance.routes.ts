import { Router, type RequestHandler } from 'express';
import {
  ComplianceControlModel,
  DataSourceModel,
  EvidenceModel,
  MembershipModel,
  OrganizationModel,
  SecurityEventModel,
  requireTenantObjectId,
} from '@cybershield/database';
import { PERMISSIONS } from '@cybershield/permissions';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { requirePermissions, requireTenantContext } from '../../middleware/auth';

export function createGovernanceRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  // Live usage metering (no fake invoices or fabricated charges)
  router.get(
    '/billing',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.BILLING_MANAGE),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const [org, events, activeSources, members, evidenceStats] = await Promise.all([
        OrganizationModel.findById(orgId).lean(),
        SecurityEventModel.countDocuments({ organizationId: orgId }),
        DataSourceModel.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
        MembershipModel.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
        EvidenceModel.aggregate<{ _id: null; totalBytes: number; count: number }>([
          { $match: { organizationId: orgId } },
          { $group: { _id: null, totalBytes: { $sum: '$sizeBytes' }, count: { $sum: 1 } } },
        ]),
      ]);
      if (!org) throw AppError.notFound('Organization not found');

      sendSuccess(res, {
        organization: {
          name: org.name,
          retentionDays: org.retentionDays,
          dataRegion: org.dataRegion,
          storageMode: org.storageMode,
        },
        usage: {
          eventsIngested: events,
          activeSources,
          activeMembers: members,
          evidenceItems: evidenceStats[0]?.count ?? 0,
          evidenceBytes: evidenceStats[0]?.totalBytes ?? 0,
        },
        billingNote:
          'Payment provider integration is not yet connected. Usage counters reflect live MongoDB records only.',
      });
    }),
  );

  // Per-framework compliance breakdown
  router.get(
    '/compliance',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.AUDIT_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const controls = await ComplianceControlModel.find({ organizationId: orgId }).lean();

      const frameworks = ['ISO_27001', 'SOC_2', 'NIST_CSF'].map((fw) => {
        const subset = controls.filter((c) => c.framework === fw);
        return {
          framework: fw,
          total: subset.length,
          implemented: subset.filter((c) => c.status === 'IMPLEMENTED').length,
          inProgress: subset.filter((c) => c.status === 'IN_PROGRESS').length,
          exception: subset.filter((c) => c.status === 'EXCEPTION').length,
          notAssessed: subset.filter((c) => c.status === 'NOT_ASSESSED').length,
        };
      });

      sendSuccess(res, {
        disclaimer:
          'Control tracking supports internal governance workflows and does NOT constitute automatic compliance certification.',
        frameworks,
      });
    }),
  );

  // Data governance & legal hold lifecycle overview
  router.get(
    '/data',
    requireAuth,
    requireTenantContext,
    requirePermissions(PERMISSIONS.ORGANIZATION_READ),
    asyncHandler(async (req, res) => {
      const orgId = requireTenantObjectId(req.tenant!.organizationId);
      const [org, heldEvidence, standardEvidence, totalEvents] = await Promise.all([
        OrganizationModel.findById(orgId).lean(),
        EvidenceModel.countDocuments({ organizationId: orgId, legalHold: true }),
        EvidenceModel.countDocuments({ organizationId: orgId, legalHold: false }),
        SecurityEventModel.countDocuments({ organizationId: orgId }),
      ]);
      if (!org) throw AppError.notFound('Organization not found');

      sendSuccess(res, {
        policy: {
          dataRegion: org.dataRegion,
          retentionDays: org.retentionDays,
          storageMode: org.storageMode,
        },
        lifecycle: {
          totalEvents,
          heldEvidence,
          standardEvidence,
        },
      });
    }),
  );

  return router;
}
