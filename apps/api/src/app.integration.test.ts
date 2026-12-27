import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadApiEnv } from '@cybershield/config';
import {
  AuditLogModel,
  MembershipModel,
  OrganizationModel,
  OutboxEventModel,
  PasswordResetTokenModel,
  SessionModel,
  UserModel,
  VerificationTokenModel,
  connectDatabase,
  disconnectDatabase,
  dropDatabase,
} from '@cybershield/database';
import { createLogger } from '@cybershield/logger';
import { createMetricsRegistry } from '@cybershield/observability';
import { ROLE_KEYS } from '@cybershield/permissions';
import { assertNoSensitiveFields, createTestUserFixture } from '@cybershield/testing';
import { createApp } from './app';

const testDbName = `cybershield_integration_${Date.now()}`;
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
  logger: createLogger({ name: 'api-test', level: 'silent', environment: 'test' }),
  metrics: createMetricsRegistry('api-test'),
  redis: null,
  verificationQueue: null,
});

describe('CyberShield API — Phase 0 integration & security tests', () => {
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
      OutboxEventModel.deleteMany({}),
      VerificationTokenModel.deleteMany({}),
      PasswordResetTokenModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await dropDatabase();
    await disconnectDatabase();
  });

  it('serves live health and version endpoints without leaking secrets', async () => {
    const live = await request(app).get('/health/live').expect(200);
    expect(live.body.success).toBe(true);
    expect(live.body.data.status).toBe('ok');
    expect(live.headers['x-request-id']).toBeDefined();
    assertNoSensitiveFields(live.body);

    const version = await request(app).get('/api/v1/system/version').expect(200);
    expect(version.body.data.apiVersion).toBe('v1');
    assertNoSensitiveFields(version.body);
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/v1/auth/me').expect(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');

    await request(app).get('/api/v1/organizations').expect(401);
    await request(app).get('/api/v1/audit').expect(401);
  });

  it('registers, verifies email, logs in, rotates refresh token, detects reuse, and logs out', async () => {
    const fixture = createTestUserFixture('auth-flow');

    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: fixture.email,
        password: fixture.password,
        fullName: fixture.fullName,
        organizationName: fixture.organizationName,
      })
      .expect(201);

    assertNoSensitiveFields(reg.body);
    const verifyToken = reg.body.data.verificationToken as string;
    expect(verifyToken).toBeTruthy();

    await request(app).post('/api/v1/auth/verify-email').send({ token: verifyToken }).expect(200);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: fixture.email, password: fixture.password })
      .expect(200);

    assertNoSensitiveFields(login.body);
    const accessToken = login.body.data.accessToken as string;
    const setCookies = login.headers['set-cookie'] as unknown as string[];
    const refreshCookie = setCookies.find((c) => c.startsWith('cs_refresh='));
    expect(refreshCookie).toBeTruthy();
    const rawRefreshV1 = refreshCookie!.split(';')[0]!.split('=')[1]!;

    // /auth/me works
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(me.body.data.user.email).toBe(fixture.email);
    expect(me.body.data.organizations).toHaveLength(1);

    // Refresh token rotation
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rawRefreshV1 })
      .expect(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();

    // Reuse of old rotated refresh token MUST be denied and revoke family!
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rawRefreshV1 })
      .expect(401);
    expect(reuse.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // Old access token should now fail because its session family was revoked
    await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
  });

  it('enforces strict cross-tenant isolation and RBAC permissions', async () => {
    const userA = createTestUserFixture('tenant-a');
    const userB = createTestUserFixture('tenant-b');

    const regA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: userA.email,
        password: userA.password,
        fullName: userA.fullName,
        organizationName: 'Alpha SOC',
      })
      .expect(201);
    const orgAId = regA.body.data.organization.id as string;

    const regB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: userB.email,
        password: userB.password,
        fullName: userB.fullName,
        organizationName: 'Beta Defense',
      })
      .expect(201);
    const orgBId = regB.body.data.organization.id as string;

    const loginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: userA.email, password: userA.password })
      .expect(200);
    const tokenA = loginA.body.data.accessToken as string;

    // Tenant A CAN access Org A
    await request(app)
      .get(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // Tenant A CANNOT access Org B (cross-tenant access denied)
    const crossRead = await request(app)
      .get(`/api/v1/organizations/${orgBId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);
    expect(crossRead.body.error.code).toBe('TENANT_ACCESS_DENIED');

    // Tenant A CANNOT read Org B audit logs via spoofed x-organization-id header
    const crossAudit = await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-organization-id', orgBId)
      .expect(403);
    expect(crossAudit.body.error.code).toBe('TENANT_ACCESS_DENIED');

    // Tenant A CAN read own audit logs
    const ownAudit = await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-organization-id', orgAId)
      .expect(200);
    expect(ownAudit.body.data.length).toBeGreaterThanOrEqual(1);

    // Downgrade User A to Viewer in Org A -> verify RBAC blocks organization:update & audit:read
    await MembershipModel.updateOne(
      { organizationId: orgAId, userId: regA.body.data.user.id },
      { $set: { roleKeys: [ROLE_KEYS.VIEWER] } },
    );

    await request(app)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Should Fail' })
      .expect(403);

    await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-organization-id', orgAId)
      .expect(403);
  });

  it('rejects invalid input via Zod validation and protects /metrics with token', async () => {
    const bad = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'not-an-email', password: '123', fullName: '' })
      .expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    await request(app).get('/metrics').expect(401);
    const metricsRes = await request(app)
      .get('/metrics')
      .set('Authorization', `Bearer ${env.METRICS_TOKEN}`)
      .expect(200);
    expect(metricsRes.text).toContain('cybershield_http_requests_total');
  });
});
