import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadApiEnv } from '@cybershield/config';
import {
  AlertModel,
  AuditLogModel,
  DetectionRuleModel,
  MembershipModel,
  OrganizationModel,
  ReplayRunModel,
  SecurityEventModel,
  SessionModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
  dropDatabase,
} from '@cybershield/database';
import { createLogger } from '@cybershield/logger';
import { createMetricsRegistry } from '@cybershield/observability';
import { ROLE_KEYS } from '@cybershield/permissions';
import { createTestUserFixture } from '@cybershield/testing';
import { createApp } from '../../app';

const testDbName = `cybershield_replay_test_${Date.now()}`;
const env = loadApiEnv({
  NODE_ENV: 'test',
  MONGODB_URI:
    process.env.MONGODB_URI ?? `mongodb://127.0.0.1:27017/${testDbName}?directConnection=true`,
  MONGODB_DB_NAME: testDbName,
  REDIS_URL: 'redis://127.0.0.1:6379',
  JWT_ACCESS_SECRET: 'test-access-secret-minimum-32-characters-long',
  JWT_REFRESH_SECRET: 'test-refresh-secret-minimum-32-characters-long',
  CSRF_SECRET: 'test-csrf-secret-minimum-32-characters-long',
  METRICS_TOKEN: 'test-metrics-token-16chars',
  COOKIE_SECURE: 'false',
});

const app = createApp({
  env,
  logger: createLogger({ name: 'replay-test', level: 'silent', environment: 'test' }),
  metrics: createMetricsRegistry('replay-test'),
  redis: null,
  verificationQueue: null,
});

describe('Detection Replay Lab & Debt Radar (DET-02) integration tests', () => {
  beforeAll(async () => {
    await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      OrganizationModel.deleteMany({}),
      MembershipModel.deleteMany({}),
      SessionModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
      DetectionRuleModel.deleteMany({}),
      SecurityEventModel.deleteMany({}),
      AlertModel.deleteMany({}),
      ReplayRunModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await dropDatabase();
    await disconnectDatabase();
  });

  async function registerAndLogin(suffix: string) {
    const f = createTestUserFixture(suffix);
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: f.email,
        password: f.password,
        fullName: f.fullName,
        organizationName: f.organizationName,
      })
      .expect(201);
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: f.email, password: f.password })
      .expect(200);
    return {
      token: login.body.data.accessToken as string,
      userId: reg.body.data.user.id as string,
      orgId: reg.body.data.organization.id as string,
    };
  }

  it('runs isolated sandbox replay, compares baseline vs candidate, creates zero live alerts, and scores debt radar', async () => {
    const tenantA = await registerAndLogin('replay-a');
    const tenantB = await registerAndLogin('replay-b');

    // Create a rule in Org A
    const ruleRes = await request(app)
      .post('/api/v1/rules')
      .set('Authorization', `Bearer ${tenantA.token}`)
      .send({
        name: 'Repeated Auth Failure',
        severity: 'HIGH',
        conditionField: 'action',
        conditionOperator: 'CONTAINS',
        conditionValue: 'login_failed',
      })
      .expect(201);
    const ruleId = ruleRes.body.data.id as string;

    // Seed 3 real events in Org A
    const now = new Date();
    await SecurityEventModel.insertMany([
      {
        organizationId: tenantA.orgId,
        eventId: 'e1',
        category: 'auth',
        action: 'auth.login_failed',
        outcome: 'FAILURE',
        severity: 'HIGH',
        eventTime: now,
        receivedAt: now,
      },
      {
        organizationId: tenantA.orgId,
        eventId: 'e2',
        category: 'auth',
        action: 'auth.login_failed_mfa',
        outcome: 'FAILURE',
        severity: 'HIGH',
        eventTime: now,
        receivedAt: now,
      },
      {
        organizationId: tenantA.orgId,
        eventId: 'e3',
        category: 'auth',
        action: 'auth.login_succeeded',
        outcome: 'SUCCESS',
        severity: 'INFO',
        eventTime: now,
        receivedAt: now,
      },
    ]);

    // Check Debt Radar BEFORE replay: rule is untested (+25) + draft (+15) = 40
    const beforeRadar = await request(app)
      .get('/api/v1/replay-lab/debt-radar')
      .set('Authorization', `Bearer ${tenantA.token}`)
      .expect(200);
    expect(beforeRadar.body.data.items[0].replayCount).toBe(0);
    expect(beforeRadar.body.data.items[0].debtScore).toBe(40);

    // Run A/B replay comparing CONTAINS 'login_failed' (2 hits) vs EQUALS 'auth.login_failed' (1 hit)
    const replay = await request(app)
      .post('/api/v1/replay-lab/runs')
      .set('Authorization', `Bearer ${tenantA.token}`)
      .send({
        ruleId,
        windowHours: 24,
        sampleLimit: 50,
        candidateCondition: {
          conditionField: 'action',
          conditionOperator: 'EQUALS',
          conditionValue: 'auth.login_failed',
        },
      })
      .expect(201);

    expect(replay.body.data.sandboxIsolated).toBe(true);
    expect(replay.body.data.eventsScanned).toBe(3);
    expect(replay.body.data.baselineMatches).toBe(2);
    expect(replay.body.data.candidateMatches).toBe(1);
    expect(replay.body.data.deltaMatches).toBe(-1);

    // CRITICAL: Sandbox replay MUST NOT create live alerts!
    const liveAlerts = await AlertModel.countDocuments({ organizationId: tenantA.orgId });
    expect(liveAlerts).toBe(0);

    // Verify audit event logged
    const replayAudit = await AuditLogModel.countDocuments({
      organizationId: tenantA.orgId,
      action: 'replay.executed',
    });
    expect(replayAudit).toBe(1);

    // Cross-tenant denial: Tenant B CANNOT replay Tenant A's rule
    await request(app)
      .post('/api/v1/replay-lab/runs')
      .set('Authorization', `Bearer ${tenantB.token}`)
      .send({ ruleId, windowHours: 24, sampleLimit: 50 })
      .expect(404);

    // Cross-tenant denial: Tenant B sees 0 runs for Org A
    const tenantBRuns = await request(app)
      .get('/api/v1/replay-lab/runs')
      .set('Authorization', `Bearer ${tenantB.token}`)
      .expect(200);
    expect(tenantBRuns.body.data).toHaveLength(0);

    // RBAC denial: Downgrade Tenant A to Viewer -> cannot run replay
    await MembershipModel.updateOne(
      { organizationId: tenantA.orgId, userId: tenantA.userId },
      { $set: { roleKeys: [ROLE_KEYS.VIEWER] } },
    );
    await request(app)
      .post('/api/v1/replay-lab/runs')
      .set('Authorization', `Bearer ${tenantA.token}`)
      .send({ ruleId, windowHours: 24, sampleLimit: 50 })
      .expect(403);
  });
});
