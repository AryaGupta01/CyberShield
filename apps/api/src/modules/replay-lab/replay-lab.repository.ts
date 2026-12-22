import {
  AlertModel,
  DetectionRuleModel,
  ReplayRunModel,
  SecurityEventModel,
  requireTenantObjectId,
  type IReplayRun,
} from '@cybershield/database';

export async function findRuleForTenant(organizationId: string, ruleId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return DetectionRuleModel.findOne({ _id: ruleId, organizationId: orgObjectId }).lean();
}

export async function listRulesForTenant(organizationId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return DetectionRuleModel.find({ organizationId: orgObjectId }).sort({ updatedAt: -1 }).lean();
}

export async function findRecentEventsForReplay(
  organizationId: string,
  sinceDate: Date,
  limit: number,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return SecurityEventModel.find({
    organizationId: orgObjectId,
    eventTime: { $gte: sinceDate },
  })
    .sort({ eventTime: -1 })
    .limit(limit)
    .lean();
}

export async function countReplayRunsForTenant(organizationId: string): Promise<number> {
  const orgObjectId = requireTenantObjectId(organizationId);
  return ReplayRunModel.countDocuments({ organizationId: orgObjectId });
}

export async function createReplayRunRecord(
  organizationId: string,
  data: Omit<IReplayRun, keyof import('mongoose').Document | 'organizationId'>,
) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return ReplayRunModel.create({
    organizationId: orgObjectId,
    ...data,
  });
}

export async function listReplayRunsForTenant(organizationId: string, limit = 25) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return ReplayRunModel.find({ organizationId: orgObjectId })
    .sort({ executedAt: -1 })
    .limit(limit)
    .lean();
}

export async function aggregateAlertStatsByRule(organizationId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return AlertModel.aggregate<{ _id: string; totalAlerts: number; falsePositives: number }>([
    { $match: { organizationId: orgObjectId, ruleId: { $ne: null } } },
    {
      $group: {
        _id: { $toString: '$ruleId' },
        totalAlerts: { $sum: 1 },
        falsePositives: {
          $sum: { $cond: [{ $eq: ['$status', 'FALSE_POSITIVE'] }, 1, 0] },
        },
      },
    },
  ]);
}

export async function aggregateReplayCountsByRule(organizationId: string) {
  const orgObjectId = requireTenantObjectId(organizationId);
  return ReplayRunModel.aggregate<{ _id: string; replayCount: number }>([
    { $match: { organizationId: orgObjectId } },
    {
      $group: {
        _id: { $toString: '$ruleId' },
        replayCount: { $sum: 1 },
      },
    },
  ]);
}
