import type { CreateReplayRunRequest } from '@cybershield/validation';
import { AppError } from '../../lib/errors';
import { recordAuditEvent } from '../audit/audit.service';
import { ruleMatchesEvent, type RuleConditionInput } from '../rules/rule-matcher';
import {
  aggregateAlertStatsByRule,
  aggregateReplayCountsByRule,
  countReplayRunsForTenant,
  createReplayRunRecord,
  findRecentEventsForReplay,
  findRuleForTenant,
  listReplayRunsForTenant,
  listRulesForTenant,
} from './replay-lab.repository';

interface RequestMeta {
  requestId: string;
  ipAddress: string;
  userAgent: string;
}

function mapReplayRunDto(doc: {
  _id: { toString(): string };
  runCode: string;
  ruleId: { toString(): string };
  ruleCode: string;
  ruleName: string;
  ruleVersion: number;
  baselineCondition: RuleConditionInput;
  candidateCondition: RuleConditionInput | null;
  windowHours: number;
  eventsScanned: number;
  baselineMatches: number;
  candidateMatches: number | null;
  deltaMatches: number | null;
  latencyMs: number;
  sampleMatches: Array<{
    eventId: string;
    action: string;
    severity: string;
    sourceIp: string | null;
    eventTime: Date;
    matchedBy: 'BASELINE' | 'CANDIDATE' | 'BOTH';
  }>;
  sandboxIsolated: boolean;
  executedBy: string;
  executedAt: Date;
}) {
  return {
    id: doc._id.toString(),
    runCode: doc.runCode,
    ruleId: doc.ruleId.toString(),
    ruleCode: doc.ruleCode,
    ruleName: doc.ruleName,
    ruleVersion: doc.ruleVersion,
    baselineCondition: doc.baselineCondition,
    candidateCondition: doc.candidateCondition,
    windowHours: doc.windowHours,
    eventsScanned: doc.eventsScanned,
    baselineMatches: doc.baselineMatches,
    candidateMatches: doc.candidateMatches,
    deltaMatches: doc.deltaMatches,
    latencyMs: doc.latencyMs,
    sampleMatches: doc.sampleMatches,
    sandboxIsolated: doc.sandboxIsolated,
    executedBy: doc.executedBy,
    executedAt: doc.executedAt,
  };
}

/**
 * Isolated sandbox replay: scans real tenant historical events and evaluates
 * baseline vs optional candidate rule condition. NEVER creates live alerts,
 * incidents, or notifications.
 */
export async function executeReplayRun(
  organizationId: string,
  userId: string,
  userEmail: string,
  input: CreateReplayRunRequest,
  meta: RequestMeta,
) {
  const rule = await findRuleForTenant(organizationId, input.ruleId);
  if (!rule) {
    throw AppError.notFound('Detection rule not found in this organization');
  }

  const baselineCondition: RuleConditionInput = {
    conditionField: rule.conditionField,
    conditionOperator: rule.conditionOperator,
    conditionValue: rule.conditionValue,
  };
  const candidateCondition: RuleConditionInput | null = input.candidateCondition ?? null;

  const sinceDate = new Date(Date.now() - input.windowHours * 3600 * 1000);
  const start = process.hrtime.bigint();
  const events = await findRecentEventsForReplay(organizationId, sinceDate, input.sampleLimit);

  let baselineMatches = 0;
  let candidateMatches = candidateCondition ? 0 : null;
  const sampleMatches: Array<{
    eventId: string;
    action: string;
    severity: string;
    sourceIp: string | null;
    eventTime: Date;
    matchedBy: 'BASELINE' | 'CANDIDATE' | 'BOTH';
  }> = [];

  for (const evt of events) {
    const flat: Record<string, unknown> = {
      category: evt.category,
      action: evt.action,
      outcome: evt.outcome,
      severity: evt.severity,
      actorId: evt.actorId,
      sourceIp: evt.sourceIp,
      message: evt.message,
    };

    const hitBase = ruleMatchesEvent(baselineCondition, flat);
    const hitCand = candidateCondition ? ruleMatchesEvent(candidateCondition, flat) : false;

    if (hitBase) baselineMatches += 1;
    if (candidateCondition && hitCand && candidateMatches !== null) {
      candidateMatches += 1;
    }

    if ((hitBase || hitCand) && sampleMatches.length < 10) {
      sampleMatches.push({
        eventId: evt.eventId,
        action: evt.action,
        severity: evt.severity,
        sourceIp: evt.sourceIp,
        eventTime: evt.eventTime,
        matchedBy: hitBase && hitCand ? 'BOTH' : hitBase ? 'BASELINE' : 'CANDIDATE',
      });
    }
  }

  const latencyMs = Math.round((Number(process.hrtime.bigint() - start) / 1e6) * 100) / 100;
  const deltaMatches = candidateMatches !== null ? candidateMatches - baselineMatches : null;
  const existingCount = await countReplayRunsForTenant(organizationId);
  const runCode = `RPL-${4001 + existingCount}`;

  const created = await createReplayRunRecord(organizationId, {
    runCode,
    ruleId: rule._id,
    ruleCode: rule.ruleCode,
    ruleName: rule.name,
    ruleVersion: rule.version,
    baselineCondition,
    candidateCondition,
    windowHours: input.windowHours,
    eventsScanned: events.length,
    baselineMatches,
    candidateMatches,
    deltaMatches,
    latencyMs,
    sampleMatches,
    sandboxIsolated: true,
    executedBy: userEmail,
    executedAt: new Date(),
  });

  await recordAuditEvent({
    organizationId,
    actorId: userId,
    actorType: 'USER',
    action: 'replay.executed',
    resourceType: 'ReplayRun',
    resourceId: created._id.toString(),
    requestId: meta.requestId,
    outcome: 'SUCCESS',
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      runCode,
      ruleCode: rule.ruleCode,
      eventsScanned: events.length,
      baselineMatches,
      candidateMatches,
      sandboxIsolated: true,
    },
  });

  return mapReplayRunDto(created);
}

export async function listReplayRuns(organizationId: string) {
  const rows = await listReplayRunsForTenant(organizationId, 25);
  return rows.map(mapReplayRunDto);
}

/**
 * Transparent heuristic Detection Debt Radar scoring (0-100).
 * Every point is explicitly explained in `factors` so engineers can act on it.
 */
export async function computeDebtRadar(organizationId: string) {
  const [rules, alertStats, replayCounts] = await Promise.all([
    listRulesForTenant(organizationId),
    aggregateAlertStatsByRule(organizationId),
    aggregateReplayCountsByRule(organizationId),
  ]);

  const alertMap = new Map(alertStats.map((s) => [s._id, s]));
  const replayMap = new Map(replayCounts.map((r) => [r._id, r.replayCount]));
  const nowMs = Date.now();

  const items = rules.map((rule) => {
    const id = rule._id.toString();
    const aStat = alertMap.get(id) ?? { totalAlerts: 0, falsePositives: 0 };
    const replayCount = replayMap.get(id) ?? 0;
    const ageDays = Math.floor((nowMs - new Date(rule.updatedAt).getTime()) / 86_400_000);
    const falsePositiveRate =
      aStat.totalAlerts > 0
        ? Math.round((aStat.falsePositives / aStat.totalAlerts) * 100)
        : 0;

    let debtScore = 0;
    const factors: string[] = [];

    if (falsePositiveRate >= 50) {
      debtScore += 40;
      factors.push(`High FP rate (${falsePositiveRate}%)`);
    } else if (falsePositiveRate >= 20) {
      debtScore += 20;
      factors.push(`Elevated FP rate (${falsePositiveRate}%)`);
    }

    if (replayCount === 0) {
      debtScore += 25;
      factors.push('Untested in Replay Lab');
    }

    if (ageDays > 90) {
      debtScore += 20;
      factors.push(`Stale (${ageDays}d since update)`);
    } else if (ageDays > 30) {
      debtScore += 10;
      factors.push(`Aging (${ageDays}d since update)`);
    }

    if (rule.status === 'DRAFT') {
      debtScore += 15;
      factors.push('Draft (not active)');
    } else if (rule.status === 'DISABLED') {
      debtScore += 15;
      factors.push('Disabled rule');
    }

    if (rule.status === 'ENABLED' && aStat.totalAlerts === 0 && replayCount === 0) {
      debtScore += 10;
      factors.push('Zero verified hits');
    }

    const cappedScore = Math.min(100, debtScore);
    const priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' =
      cappedScore >= 70
        ? 'CRITICAL'
        : cappedScore >= 45
          ? 'HIGH'
          : cappedScore >= 25
            ? 'MEDIUM'
            : 'LOW';

    return {
      ruleId: id,
      ruleCode: rule.ruleCode,
      name: rule.name,
      status: rule.status,
      severity: rule.severity,
      version: rule.version,
      totalAlerts: aStat.totalAlerts,
      falsePositives: aStat.falsePositives,
      falsePositiveRate,
      replayCount,
      ageDays,
      debtScore: cappedScore,
      priority,
      factors,
    };
  });

  items.sort((a, b) => b.debtScore - a.debtScore);

  const highDebtCount = items.filter((i) => i.debtScore >= 45).length;
  const untestedCount = items.filter((i) => i.replayCount === 0).length;
  const averageDebtScore =
    items.length > 0
      ? Math.round(items.reduce((sum, i) => sum + i.debtScore, 0) / items.length)
      : 0;

  return {
    summary: {
      totalRules: items.length,
      highDebtCount,
      untestedCount,
      averageDebtScore,
    },
    items,
  };
}
