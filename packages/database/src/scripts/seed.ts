import crypto from 'crypto';
import { loadDotEnv } from '@cybershield/config';
import { createLogger } from '@cybershield/logger';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLES,
  PERMISSION_DESCRIPTIONS,
  ROLE_KEYS,
} from '@cybershield/permissions';
import { hashPassword, sha256Hash } from '@cybershield/security';
import {
  AlertModel,
  ApprovalRequestModel,
  AssetModel,
  AuditLogModel,
  ComplianceControlModel,
  DataSourceModel,
  DetectionRuleModel,
  EvidenceModel,
  FeatureFlagModel,
  IncidentModel,
  IntegrationModel,
  MembershipModel,
  OrganizationModel,
  PermissionModel,
  PlaybookModel,
  PlaybookRunModel,
  ReplayRunModel,
  ReportModel,
  RoleModel,
  SecurityEventModel,
  ThreatIndicatorModel,
  UserModel,
  VulnerabilityModel,
  connectDatabase,
  disconnectDatabase,
} from '../index';

loadDotEnv();
const logger = createLogger({
  name: 'cybershield-db-seed',
  level: process.env.LOG_LEVEL ?? 'info',
});

/**
 * STRICT SAFETY GUARD: Development seed scripts must never execute against production.
 */
function assertNonProduction(): void {
  const env = (process.env.NODE_ENV ?? 'development').toLowerCase();
  if (env === 'production' || env === 'staging') {
    throw new Error(`Refusing to run development seed script in NODE_ENV=${env}`);
  }
}

async function runSeed(): Promise<void> {
  assertNonProduction();

  const uri =
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/cybershield_dev?directConnection=true';
  const dbName = process.env.MONGODB_DB_NAME ?? 'cybershield_dev';
  await connectDatabase({ uri, dbName });

  // 1. Permissions & system roles
  for (const key of ALL_PERMISSIONS) {
    const category = key.split(':')[0] ?? 'general';
    await PermissionModel.updateOne(
      { key },
      { $set: { key, description: PERMISSION_DESCRIPTIONS[key], category } },
      { upsert: true },
    );
  }
  for (const role of DEFAULT_ROLES) {
    await RoleModel.updateOne(
      { key: role.key, organizationId: null },
      {
        $set: {
          key: role.key,
          name: role.name,
          scope: role.scope,
          description: role.description,
          permissions: [...role.permissions],
          isSystem: true,
          organizationId: null,
        },
      },
      { upsert: true },
    );
  }

  // 2. Development users
  const devPassword =
    process.env.DEV_SEED_PASSWORD ?? `DevOnly!${crypto.randomBytes(6).toString('hex')}`;
  const passwordHash = await hashPassword(devPassword);
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400 * 1000);

  const seedUsers = [
    { email: 'owner@acme-security.example', fullName: 'Maya Rivera', isPlatformAdmin: false },
    { email: 'analyst@acme-security.example', fullName: 'Evan Chen', isPlatformAdmin: false },
    { email: 'responder@acme-security.example', fullName: 'Lina Patel', isPlatformAdmin: false },
    { email: 'auditor@acme-security.example', fullName: 'Noah Williams', isPlatformAdmin: false },
    { email: 'owner@northstar-defense.example', fullName: 'Alex Morgan', isPlatformAdmin: false },
    {
      email: 'platform-admin@cybershield.example',
      fullName: 'Dev Platform Operator',
      isPlatformAdmin: true,
    },
  ];

  const userMap = new Map<string, string>();
  for (const item of seedUsers) {
    const existing = await UserModel.findOne({ email: item.email });
    if (existing) {
      await UserModel.updateOne(
        { _id: existing._id },
        {
          $set: {
            fullName: item.fullName,
            status: 'ACTIVE',
            ...(process.env.DEV_SEED_PASSWORD ? { passwordHash } : {}),
          },
        },
      );
      userMap.set(item.email, existing._id.toString());
    } else {
      const created = await UserModel.create({
        email: item.email,
        fullName: item.fullName,
        passwordHash,
        status: 'ACTIVE',
        emailVerifiedAt: now,
        isPlatformAdmin: item.isPlatformAdmin,
      });
      userMap.set(item.email, created._id.toString());
    }
  }

  const acmeOwnerId = userMap.get('owner@acme-security.example')!;
  const northstarOwnerId = userMap.get('owner@northstar-defense.example')!;

  const acmeOrg = await OrganizationModel.findOneAndUpdate(
    { slug: 'acme-security' },
    {
      $setOnInsert: {
        name: 'Acme Security Corp (Dev Fixture)',
        slug: 'acme-security',
        status: 'ACTIVE',
        dataRegion: 'us-east',
        retentionDays: 90,
        storageMode: 'SHARED',
        createdBy: acmeOwnerId,
      },
    },
    { upsert: true, new: true },
  );

  const northstarOrg = await OrganizationModel.findOneAndUpdate(
    { slug: 'northstar-defense' },
    {
      $setOnInsert: {
        name: 'Northstar Defense Labs (Dev Fixture)',
        slug: 'northstar-defense',
        status: 'ACTIVE',
        dataRegion: 'eu-west',
        retentionDays: 180,
        storageMode: 'SHARED',
        createdBy: northstarOwnerId,
      },
    },
    { upsert: true, new: true },
  );

  const memberships = [
    { organizationId: acmeOrg._id, userId: acmeOwnerId, roleKeys: [ROLE_KEYS.ORGANIZATION_OWNER] },
    {
      organizationId: acmeOrg._id,
      userId: userMap.get('analyst@acme-security.example')!,
      roleKeys: [ROLE_KEYS.SECURITY_ANALYST],
    },
    {
      organizationId: acmeOrg._id,
      userId: userMap.get('responder@acme-security.example')!,
      roleKeys: [ROLE_KEYS.INCIDENT_RESPONDER],
    },
    {
      organizationId: acmeOrg._id,
      userId: userMap.get('auditor@acme-security.example')!,
      roleKeys: [ROLE_KEYS.AUDITOR],
    },
    {
      organizationId: northstarOrg._id,
      userId: northstarOwnerId,
      roleKeys: [ROLE_KEYS.ORGANIZATION_OWNER],
    },
  ];
  for (const m of memberships) {
    await MembershipModel.updateOne(
      { organizationId: m.organizationId, userId: m.userId },
      { $setOnInsert: { roleKeys: m.roleKeys, status: 'ACTIVE', joinedAt: now } },
      { upsert: true },
    );
  }

  await FeatureFlagModel.updateOne(
    { key: 'realtime_events' },
    {
      $setOnInsert: {
        key: 'realtime_events',
        description: 'Enable Socket.io authenticated rooms',
        enabled: true,
        organizationIds: [],
      },
    },
    { upsert: true },
  );

  // Target org for rich dev fixture telemetry: acme-security
  const orgId = acmeOrg._id;

  // 3. Data Sources (6)
  const sourceDefs = [
    {
      name: 'prod-nginx-edge',
      type: 'NGINX',
      desc: 'Edge reverse proxy access & WAF logs',
      events: 420,
      hb: hoursAgo(0.1),
    },
    {
      name: 'idp-okta-gateway',
      type: 'CLOUD_AUDIT',
      desc: 'Identity provider authentication audit stream',
      events: 310,
      hb: hoursAgo(0.2),
    },
    {
      name: 'linux-bastion-01',
      type: 'LINUX_FLUENT_BIT',
      desc: 'SSH auth & sudo telemetry via Fluent Bit',
      events: 185,
      hb: hoursAgo(0.4),
    },
    {
      name: 'payments-api-sdk',
      type: 'NODE_SDK',
      desc: 'Application security audit events',
      events: 140,
      hb: hoursAgo(0.5),
    },
    {
      name: 'firewall-core-east',
      type: 'SYSLOG_TLS',
      desc: 'Boundary firewall deny/allow syslog stream',
      events: 95,
      hb: hoursAgo(30),
    }, // stale sensor demo
    {
      name: 'staging-http-collector',
      type: 'HTTP_JSON',
      desc: 'Pre-production JSON event collector',
      events: 40,
      hb: hoursAgo(48),
    }, // stale sensor demo
  ] as const;

  const sourceIds: string[] = [];
  for (const s of sourceDefs) {
    const existing = await DataSourceModel.findOne({ organizationId: orgId, name: s.name });
    if (existing) {
      sourceIds.push(existing._id.toString());
    } else {
      const dummyKey = `cs_src_dev_${crypto.randomBytes(8).toString('hex')}`;
      const created = await DataSourceModel.create({
        organizationId: orgId,
        name: s.name,
        type: s.type,
        description: s.desc,
        status: 'ACTIVE',
        keyPrefix: dummyKey.slice(0, 14),
        keyHash: sha256Hash(dummyKey),
        lastHeartbeatAt: s.hb,
        eventsIngestedCount: s.events,
        createdBy: acmeOwnerId,
      });
      sourceIds.push(created._id.toString());
    }
  }

  // 4. Assets (10)
  const assetDefs = [
    {
      hostname: 'idp-gateway-03.acme.internal',
      ipAddress: '10.10.0.14',
      type: 'SERVER',
      environment: 'PROD',
      criticality: 'CRITICAL',
      owner: 'IAM Team',
    },
    {
      hostname: 'billing-api-prod-01.acme.internal',
      ipAddress: '10.10.2.21',
      type: 'CONTAINER',
      environment: 'PROD',
      criticality: 'CRITICAL',
      owner: 'Payments',
    },
    {
      hostname: 'edge-nginx-east-01.acme.internal',
      ipAddress: '10.10.1.5',
      type: 'NETWORK_DEVICE',
      environment: 'PROD',
      criticality: 'HIGH',
      owner: 'Platform',
    },
    {
      hostname: 'bastion-ssh-01.acme.internal',
      ipAddress: '10.10.4.9',
      type: 'SERVER',
      environment: 'PROD',
      criticality: 'CRITICAL',
      owner: 'SRE',
    },
    {
      hostname: 'analytics-worker-02.acme.internal',
      ipAddress: '10.10.5.33',
      type: 'CONTAINER',
      environment: 'PROD',
      criticality: 'MEDIUM',
      owner: 'Data',
    },
    {
      hostname: 'db-replica-02.acme.internal',
      ipAddress: '10.10.9.12',
      type: 'SERVER',
      environment: 'PROD',
      criticality: 'CRITICAL',
      owner: 'DBA',
    },
    {
      hostname: 'k8s-ingress-west.acme.internal',
      ipAddress: '10.20.1.4',
      type: 'CLOUD_SERVICE',
      environment: 'PROD',
      criticality: 'HIGH',
      owner: 'Platform',
    },
    {
      hostname: 'eng-laptop-042.acme.internal',
      ipAddress: '172.16.4.42',
      type: 'WORKSTATION',
      environment: 'DEV',
      criticality: 'LOW',
      owner: 'Engineering',
    },
    {
      hostname: 'staging-api-01.acme.internal',
      ipAddress: '10.30.2.10',
      type: 'CONTAINER',
      environment: 'STAGING',
      criticality: 'MEDIUM',
      owner: 'Core',
    },
    {
      hostname: 'backup-vault-01.acme.internal',
      ipAddress: '10.10.8.88',
      type: 'CLOUD_SERVICE',
      environment: 'PROD',
      criticality: 'HIGH',
      owner: 'Security',
    },
  ];
  for (const a of assetDefs) {
    await AssetModel.updateOne(
      { organizationId: orgId, hostname: a.hostname },
      { $setOnInsert: a },
      { upsert: true },
    );
  }

  // 5. Threat Indicators / IOCs (12)
  const iocDefs = [
    {
      type: 'IP',
      value: '198.51.100.42',
      confidence: 92,
      source: 'internal-honeypot',
      notes: 'Repeated credential stuffing',
    },
    {
      type: 'IP',
      value: '203.0.113.77',
      confidence: 86,
      source: 'abuse-feed',
      notes: 'Known SSH scanner',
    },
    {
      type: 'IP',
      value: '192.0.2.19',
      confidence: 74,
      source: 'manual',
      notes: 'Suspicious API scraping',
    },
    {
      type: 'IP',
      value: '198.51.100.108',
      confidence: 65,
      source: 'waf-blocklist',
      notes: 'SQLi probe source',
    },
    {
      type: 'DOMAIN',
      value: 'auth-verify-secure.example',
      confidence: 95,
      source: 'phish-report',
      notes: 'Lookalike login domain',
    },
    {
      type: 'DOMAIN',
      value: 'c2-beacon-node.example',
      confidence: 88,
      source: 'intel-feed',
      notes: 'Beacon domain fixture',
    },
    {
      type: 'DOMAIN',
      value: 'cdn-assets-fake.example',
      confidence: 60,
      source: 'manual',
      notes: 'Suspicious redirector',
    },
    {
      type: 'URL',
      value: 'https://auth-verify-secure.example/reset',
      confidence: 91,
      source: 'phish-report',
      notes: 'Credential harvester URL',
    },
    {
      type: 'URL',
      value: 'https://c2-beacon-node.example/api/poll',
      confidence: 84,
      source: 'intel-feed',
      notes: 'Polling endpoint',
    },
    {
      type: 'HASH',
      value: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      confidence: 90,
      source: 'sandbox',
      notes: 'Demo SHA-256 fixture',
    },
    {
      type: 'HASH',
      value: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
      confidence: 72,
      source: 'edr-sighting',
      notes: 'Demo binary digest',
    },
    {
      type: 'IP',
      value: '203.0.113.144',
      confidence: 81,
      source: 'manual',
      notes: 'Brute force source',
    },
  ] as const;
  for (const ioc of iocDefs) {
    await ThreatIndicatorModel.updateOne(
      { organizationId: orgId, type: ioc.type, value: ioc.value },
      { $setOnInsert: { ...ioc, createdBy: acmeOwnerId } },
      { upsert: true },
    );
  }

  // 6. Detection Rules (8)
  const ruleDefs = [
    {
      ruleCode: 'RULE-101',
      name: 'Repeated Authentication Failures',
      severity: 'HIGH',
      status: 'ENABLED',
      conditionField: 'action',
      conditionOperator: 'CONTAINS',
      conditionValue: 'login_failed',
      hitCount: 14,
      version: 3,
    },
    {
      ruleCode: 'RULE-102',
      name: 'Privileged Role Escalation',
      severity: 'CRITICAL',
      status: 'ENABLED',
      conditionField: 'action',
      conditionOperator: 'CONTAINS',
      conditionValue: 'role_granted',
      hitCount: 5,
      version: 2,
    },
    {
      ruleCode: 'RULE-103',
      name: 'Credential Replay Detected',
      severity: 'CRITICAL',
      status: 'ENABLED',
      conditionField: 'action',
      conditionOperator: 'EQUALS',
      conditionValue: 'auth.token_reuse',
      hitCount: 4,
      version: 2,
    },
    {
      ruleCode: 'RULE-104',
      name: 'Suspicious Sudo Execution',
      severity: 'HIGH',
      status: 'ENABLED',
      conditionField: 'message',
      conditionOperator: 'CONTAINS',
      conditionValue: 'sudo',
      hitCount: 9,
      version: 1,
    },
    {
      ruleCode: 'RULE-105',
      name: 'WAF SQL Injection Probe',
      severity: 'MEDIUM',
      status: 'ENABLED',
      conditionField: 'category',
      conditionOperator: 'EQUALS',
      conditionValue: 'waf',
      hitCount: 18,
      version: 1,
    },
    {
      ruleCode: 'RULE-106',
      name: 'Dormant Admin Sign-in',
      severity: 'MEDIUM',
      status: 'DRAFT',
      conditionField: 'action',
      conditionOperator: 'CONTAINS',
      conditionValue: 'dormant_login',
      hitCount: 0,
      version: 1,
    },
    {
      ruleCode: 'RULE-107',
      name: 'Large Bulk Data Export',
      severity: 'HIGH',
      status: 'ENABLED',
      conditionField: 'action',
      conditionOperator: 'CONTAINS',
      conditionValue: 'export',
      hitCount: 0,
      version: 1,
    },
    {
      ruleCode: 'RULE-108',
      name: 'Legacy TLS Handshake',
      severity: 'LOW',
      status: 'DISABLED',
      conditionField: 'message',
      conditionOperator: 'CONTAINS',
      conditionValue: 'TLSv1.0',
      hitCount: 0,
      version: 1,
    },
  ] as const;

  const ruleMap = new Map<string, string>();
  for (const r of ruleDefs) {
    const doc = await DetectionRuleModel.findOneAndUpdate(
      { organizationId: orgId, ruleCode: r.ruleCode },
      {
        $setOnInsert: {
          ...r,
          description: `Seeded detection rule: ${r.name}`,
          createdBy: acmeOwnerId,
        },
      },
      { upsert: true, new: true },
    );
    ruleMap.set(r.ruleCode, doc._id.toString());
  }

  // 7. Security Events (120 realistic events spanning last 24h for charts + anomaly z-score!)
  const actions = [
    {
      category: 'auth',
      action: 'auth.login_failed',
      outcome: 'FAILURE',
      severity: 'HIGH',
      msg: 'Repeated invalid password attempt',
      ip: '198.51.100.42',
    },
    {
      category: 'auth',
      action: 'auth.login_succeeded',
      outcome: 'SUCCESS',
      severity: 'INFO',
      msg: 'Operator session issued',
      ip: '10.10.0.14',
    },
    {
      category: 'auth',
      action: 'auth.token_reuse',
      outcome: 'FAILURE',
      severity: 'CRITICAL',
      msg: 'Rotated refresh token reuse detected',
      ip: '198.51.100.42',
    },
    {
      category: 'iam',
      action: 'iam.role_granted',
      outcome: 'SUCCESS',
      severity: 'CRITICAL',
      msg: 'Privileged admin role assigned',
      ip: '10.10.4.9',
    },
    {
      category: 'waf',
      action: 'waf.sqli_blocked',
      outcome: 'FAILURE',
      severity: 'MEDIUM',
      msg: 'Blocked SQLi query parameter on /api/v1/search',
      ip: '198.51.100.108',
    },
    {
      category: 'system',
      action: 'ssh.sudo_exec',
      outcome: 'SUCCESS',
      severity: 'HIGH',
      msg: 'User executed sudo systemctl restart nginx',
      ip: '203.0.113.77',
    },
    {
      category: 'network',
      action: 'firewall.deny',
      outcome: 'FAILURE',
      severity: 'LOW',
      msg: 'Outbound port 4444 blocked by policy',
      ip: '192.0.2.19',
    },
    {
      category: 'audit',
      action: 'data.export',
      outcome: 'SUCCESS',
      severity: 'MEDIUM',
      msg: 'CSV log export completed',
      ip: '10.10.2.21',
    },
  ] as const;

  const eventDocs = [];
  for (let i = 0; i < 120; i += 1) {
    // Create a natural spike around 5 hours ago so Anomaly Detection flags a real outlier!
    const hourOffset = i >= 85 && i <= 108 ? 5 + (i % 2) * 0.2 : i % 24;
    const tpl = actions[i % actions.length]!;
    eventDocs.push({
      organizationId: orgId,
      sourceId: sourceIds[i % sourceIds.length]!,
      eventId: `seed-evt-${String(i + 1).padStart(4, '0')}`,
      category: tpl.category,
      action: tpl.action,
      outcome: tpl.outcome,
      severity: tpl.severity,
      actorId: `user-${(i % 6) + 1}@acme-security.example`,
      sourceIp: tpl.ip,
      destinationIp: '10.10.1.5',
      message: `${tpl.msg} [seq=${i + 1}]`,
      attributes: { env: 'prod', seeded: true },
      eventTime: hoursAgo(hourOffset),
      receivedAt: hoursAgo(hourOffset),
    });
  }
  await SecurityEventModel.insertMany(eventDocs, { ordered: false }).catch(() => undefined);

  // 8. Incidents (10)
  const incidentDefs = [
    {
      code: 'INC-1001',
      title: 'Privileged account credential replay',
      severity: 'CRITICAL',
      status: 'INVESTIGATING',
      owner: 'Maya Rivera',
      hrs: 1,
    },
    {
      code: 'INC-1002',
      title: 'Unexpected production role assignment',
      severity: 'HIGH',
      status: 'CONTAINED',
      owner: 'Evan Chen',
      hrs: 4,
    },
    {
      code: 'INC-1003',
      title: 'Anomalous access to shared files',
      severity: 'MEDIUM',
      status: 'TRIAGE',
      owner: 'Lina Patel',
      hrs: 7,
    },
    {
      code: 'INC-1004',
      title: 'Endpoint telemetry interruption',
      severity: 'LOW',
      status: 'OPEN',
      owner: 'Noah Williams',
      hrs: 12,
    },
    {
      code: 'INC-1005',
      title: 'Unrecognized service credential use',
      severity: 'HIGH',
      status: 'RECOVERED',
      owner: 'Maya Rivera',
      hrs: 22,
    },
    {
      code: 'INC-1006',
      title: 'WAF SQLi burst on billing gateway',
      severity: 'HIGH',
      status: 'INVESTIGATING',
      owner: 'Evan Chen',
      hrs: 3,
    },
    {
      code: 'INC-1007',
      title: 'SSH brute force targeting bastion-01',
      severity: 'CRITICAL',
      status: 'OPEN',
      owner: 'Lina Patel',
      hrs: 2,
    },
    {
      code: 'INC-1008',
      title: 'Unapproved bulk data export request',
      severity: 'MEDIUM',
      status: 'TRIAGE',
      owner: 'Noah Williams',
      hrs: 16,
    },
    {
      code: 'INC-1009',
      title: 'Expired TLS certificate on edge node',
      severity: 'LOW',
      status: 'CLOSED',
      owner: 'Evan Chen',
      hrs: 48,
    },
    {
      code: 'INC-1010',
      title: 'Repeated MFA denial from unknown IP',
      severity: 'HIGH',
      status: 'CONTAINED',
      owner: 'Maya Rivera',
      hrs: 9,
    },
  ] as const;

  const incMap = new Map<string, string>();
  for (const inc of incidentDefs) {
    const doc = await IncidentModel.findOneAndUpdate(
      { organizationId: orgId, incidentCode: inc.code },
      {
        $setOnInsert: {
          title: inc.title,
          description: `Seeded development fixture for ${inc.title}.`,
          severity: inc.severity,
          status: inc.status,
          ownerId: acmeOwnerId,
          ownerName: inc.owner,
          slaDueAt: new Date(
            now.getTime() + (inc.status === 'CLOSED' ? -3600 : inc.hrs * 3600) * 1000,
          ),
          createdBy: acmeOwnerId,
        },
      },
      { upsert: true, new: true },
    );
    incMap.set(inc.code, doc._id.toString());
  }

  // 9. Alerts (18 across all severities + statuses + FP ratios for Debt Radar!)
  const alertDefs = [
    {
      code: 'ALT-2001',
      rule: 'RULE-103',
      title: 'Credential replay on privileged account',
      sev: 'CRITICAL',
      status: 'INVESTIGATING',
      risk: 96,
      ip: '198.51.100.42',
      inc: 'INC-1001',
      h: 1,
    },
    {
      code: 'ALT-2002',
      rule: 'RULE-102',
      title: 'Anomalous role grant to production group',
      sev: 'CRITICAL',
      status: 'OPEN',
      risk: 93,
      ip: '10.10.4.9',
      inc: 'INC-1002',
      h: 2,
    },
    {
      code: 'ALT-2003',
      rule: 'RULE-101',
      title: 'Repeated SSH authentication failures',
      sev: 'HIGH',
      status: 'OPEN',
      risk: 82,
      ip: '203.0.113.77',
      inc: 'INC-1007',
      h: 2,
    },
    {
      code: 'ALT-2004',
      rule: 'RULE-104',
      title: 'Suspicious sudo command on bastion-01',
      sev: 'HIGH',
      status: 'ACKNOWLEDGED',
      risk: 78,
      ip: '203.0.113.77',
      inc: null,
      h: 3,
    },
    {
      code: 'ALT-2005',
      rule: 'RULE-105',
      title: 'SQL injection probe blocked by WAF',
      sev: 'MEDIUM',
      status: 'OPEN',
      risk: 64,
      ip: '198.51.100.108',
      inc: 'INC-1006',
      h: 4,
    },
    {
      code: 'ALT-2006',
      rule: 'RULE-105',
      title: 'WAF rule hit (benign scanner)',
      sev: 'MEDIUM',
      status: 'FALSE_POSITIVE',
      risk: 35,
      ip: '192.0.2.19',
      inc: null,
      h: 5,
    },
    {
      code: 'ALT-2007',
      rule: 'RULE-105',
      title: 'WAF query string anomaly',
      sev: 'MEDIUM',
      status: 'FALSE_POSITIVE',
      risk: 30,
      ip: '192.0.2.19',
      inc: null,
      h: 6,
    },
    {
      code: 'ALT-2008',
      rule: 'RULE-101',
      title: 'Multiple failed logins from known IOC IP',
      sev: 'HIGH',
      status: 'OPEN',
      risk: 85,
      ip: '198.51.100.42',
      inc: null,
      h: 6,
    },
    {
      code: 'ALT-2009',
      rule: 'RULE-101',
      title: 'API key auth failure burst',
      sev: 'HIGH',
      status: 'CLOSED',
      risk: 70,
      ip: '192.0.2.19',
      inc: null,
      h: 9,
    },
    {
      code: 'ALT-2010',
      rule: 'RULE-103',
      title: 'Refresh token reuse attempt',
      sev: 'CRITICAL',
      status: 'INVESTIGATING',
      risk: 95,
      ip: '198.51.100.42',
      inc: 'INC-1001',
      h: 10,
    },
    {
      code: 'ALT-2011',
      rule: 'RULE-104',
      title: 'Elevated shell launched from cron',
      sev: 'HIGH',
      status: 'FALSE_POSITIVE',
      risk: 42,
      ip: '10.10.4.9',
      inc: null,
      h: 12,
    },
    {
      code: 'ALT-2012',
      rule: 'RULE-105',
      title: 'Cross-site scripting payload blocked',
      sev: 'MEDIUM',
      status: 'OPEN',
      risk: 58,
      ip: '198.51.100.108',
      inc: null,
      h: 13,
    },
    {
      code: 'ALT-2013',
      rule: 'RULE-101',
      title: 'Login failure spike on portal',
      sev: 'LOW',
      status: 'OPEN',
      risk: 28,
      ip: '203.0.113.144',
      inc: null,
      h: 15,
    },
    {
      code: 'ALT-2014',
      rule: 'RULE-102',
      title: 'Service account added to billing group',
      sev: 'CRITICAL',
      status: 'OPEN',
      risk: 91,
      ip: '10.10.2.21',
      inc: null,
      h: 16,
    },
    {
      code: 'ALT-2015',
      rule: 'RULE-105',
      title: 'Repeated malformed JSON request',
      sev: 'LOW',
      status: 'CLOSED',
      risk: 22,
      ip: '192.0.2.19',
      inc: null,
      h: 18,
    },
    {
      code: 'ALT-2016',
      rule: 'RULE-104',
      title: 'Unusual package install detected',
      sev: 'LOW',
      status: 'ACKNOWLEDGED',
      risk: 33,
      ip: '10.10.5.33',
      inc: null,
      h: 20,
    },
    {
      code: 'ALT-2017',
      rule: 'RULE-101',
      title: 'Informational auth audit note',
      sev: 'INFO',
      status: 'CLOSED',
      risk: 10,
      ip: '10.10.0.14',
      inc: null,
      h: 22,
    },
    {
      code: 'ALT-2018',
      rule: 'RULE-105',
      title: 'Bot crawler rate limit hit',
      sev: 'INFO',
      status: 'CLOSED',
      risk: 12,
      ip: '198.51.100.108',
      inc: null,
      h: 23,
    },
  ] as const;

  for (const a of alertDefs) {
    await AlertModel.updateOne(
      { organizationId: orgId, alertCode: a.code },
      {
        $setOnInsert: {
          ruleId: ruleMap.get(a.rule) ?? null,
          title: a.title,
          severity: a.sev,
          status: a.status,
          riskScore: a.risk,
          sourceIp: a.ip,
          linkedIncidentId: a.inc ? (incMap.get(a.inc) ?? null) : null,
          assigneeName: 'Maya Rivera',
          eventCount: 3,
          lastSeenAt: hoursAgo(a.h),
        },
      },
      { upsert: true },
    );
  }

  // 10. Evidence Vault (5)
  const evidenceDefs = [
    {
      code: 'EVD-3001',
      title: 'Okta auth replay JSON snapshot',
      source: 'idp-okta-gateway',
      payload: 'okt_replay_payload_fixture_v1',
      hold: true,
    },
    {
      code: 'EVD-3002',
      title: 'Bastion SSH auth.log excerpt',
      source: 'linux-bastion-01',
      payload: 'ssh_auth_log_fixture_v1',
      hold: true,
    },
    {
      code: 'EVD-3003',
      title: 'WAF SQLi request capture',
      source: 'prod-nginx-edge',
      payload: 'waf_sqli_capture_fixture_v1',
      hold: false,
    },
    {
      code: 'EVD-3004',
      title: 'IAM role diff audit export',
      source: 'idp-okta-gateway',
      payload: 'iam_role_diff_fixture_v1',
      hold: false,
    },
    {
      code: 'EVD-3005',
      title: 'Payments API error stack trace',
      source: 'payments-api-sdk',
      payload: 'payments_stack_fixture_v1',
      hold: false,
    },
  ];
  for (const e of evidenceDefs) {
    await EvidenceModel.updateOne(
      { organizationId: orgId, evidenceCode: e.code },
      {
        $setOnInsert: {
          title: e.title,
          source: e.source,
          sha256Digest: sha256Hash(e.payload),
          sizeBytes: Buffer.byteLength(e.payload, 'utf8'),
          legalHold: e.hold,
          collectedBy: acmeOwnerId,
          collectedAt: hoursAgo(4),
        },
      },
      { upsert: true },
    );
  }

  // 11. Vulnerabilities (8)
  const vulnDefs = [
    {
      cveId: 'CVE-2025-21401',
      title: 'OpenSSL TLS handshake memory exposure',
      severity: 'CRITICAL',
      assetHostname: 'edge-nginx-east-01.acme.internal',
      cvssScore: 9.8,
      status: 'OPEN',
    },
    {
      cveId: 'CVE-2025-19822',
      title: 'Container runtime privilege escalation',
      severity: 'CRITICAL',
      assetHostname: 'billing-api-prod-01.acme.internal',
      cvssScore: 9.1,
      status: 'OPEN',
    },
    {
      cveId: 'CVE-2025-17740',
      title: 'JWT parser algorithm confusion',
      severity: 'HIGH',
      assetHostname: 'idp-gateway-03.acme.internal',
      cvssScore: 8.6,
      status: 'IN_PROGRESS',
    },
    {
      cveId: 'CVE-2024-50112',
      title: 'SSH weak key exchange cipher enabled',
      severity: 'HIGH',
      assetHostname: 'bastion-ssh-01.acme.internal',
      cvssScore: 7.5,
      status: 'OPEN',
    },
    {
      cveId: 'CVE-2024-44901',
      title: 'Outdated Node.js dependency ReDoS',
      severity: 'MEDIUM',
      assetHostname: 'analytics-worker-02.acme.internal',
      cvssScore: 5.9,
      status: 'OPEN',
    },
    {
      cveId: 'CVE-2024-39812',
      title: 'Missing HSTS header on staging ingress',
      severity: 'LOW',
      assetHostname: 'staging-api-01.acme.internal',
      cvssScore: 3.7,
      status: 'MITIGATED',
    },
    {
      cveId: 'CVE-2024-31209',
      title: 'Database backup bucket overly broad ACL',
      severity: 'HIGH',
      assetHostname: 'backup-vault-01.acme.internal',
      cvssScore: 8.0,
      status: 'OPEN',
    },
    {
      cveId: 'CVE-2024-28114',
      title: 'Verbose debug endpoint exposed internally',
      severity: 'MEDIUM',
      assetHostname: 'eng-laptop-042.acme.internal',
      cvssScore: 5.3,
      status: 'CLOSED',
    },
  ] as const;
  for (const v of vulnDefs) {
    await VulnerabilityModel.updateOne(
      { organizationId: orgId, cveId: v.cveId, assetHostname: v.assetHostname },
      { $setOnInsert: v },
      { upsert: true },
    );
  }

  // 12. Playbooks (4), Runs (3), Approvals (3)
  const pbDefs = [
    {
      name: 'High-Severity Alert Triage',
      trigger: 'ALERT_CREATED',
      actionType: 'NOTIFY',
      mode: 'DRY_RUN',
      runCount: 2,
    },
    {
      name: 'Enrich Alert Source IP',
      trigger: 'ALERT_CREATED',
      actionType: 'ENRICH_IOC',
      mode: 'DRY_RUN',
      runCount: 1,
    },
    {
      name: 'Suspend Compromised Account',
      trigger: 'MANUAL',
      actionType: 'CONTAINMENT_APPROVAL',
      mode: 'APPROVAL_REQUIRED',
      runCount: 1,
    },
    {
      name: 'Open Jira Incident Ticket',
      trigger: 'INCIDENT_CREATED',
      actionType: 'CREATE_TICKET',
      mode: 'DRY_RUN',
      runCount: 0,
    },
  ] as const;
  for (const pb of pbDefs) {
    const doc = await PlaybookModel.findOneAndUpdate(
      { organizationId: orgId, name: pb.name },
      { $setOnInsert: { ...pb, description: `Seeded playbook: ${pb.name}`, enabled: true } },
      { upsert: true, new: true },
    );
    const existingRun = await PlaybookRunModel.findOne({
      organizationId: orgId,
      playbookId: doc._id,
    });
    if (!existingRun && pb.runCount > 0) {
      await PlaybookRunModel.create({
        organizationId: orgId,
        playbookId: doc._id,
        playbookName: pb.name,
        mode: pb.mode,
        status: pb.mode === 'APPROVAL_REQUIRED' ? 'AWAITING_APPROVAL' : 'SIMULATED',
        triggeredBy: 'owner@acme-security.example',
        summary:
          pb.mode === 'APPROVAL_REQUIRED'
            ? 'Awaiting SOC Manager approval'
            : 'Dry-run completed; zero side effects',
        startedAt: hoursAgo(3),
      });
    }
  }

  const approvalDefs = [
    {
      title: 'Isolate host bastion-ssh-01',
      actionType: 'HOST_ISOLATION',
      targetScope: 'bastion-ssh-01.acme.internal',
      reason: 'Repeated SSH brute-force attempts (INC-1007)',
      status: 'PENDING',
    },
    {
      title: 'Revoke privileged token family',
      actionType: 'SESSION_REVOCATION',
      targetScope: 'user-svc-billing',
      reason: 'Credential replay detected (INC-1001)',
      status: 'PENDING',
    },
    {
      title: 'Block egress IP 198.51.100.42',
      actionType: 'FIREWALL_BLOCK',
      targetScope: 'edge-nginx-east-01',
      reason: 'Confirmed honeypot IOC',
      status: 'APPROVED',
    },
  ] as const;
  for (const ap of approvalDefs) {
    await ApprovalRequestModel.updateOne(
      { organizationId: orgId, title: ap.title },
      {
        $setOnInsert: {
          ...ap,
          requestedBy: 'analyst@acme-security.example',
          decidedBy: ap.status === 'APPROVED' ? 'owner@acme-security.example' : null,
          decidedAt: ap.status === 'APPROVED' ? hoursAgo(2) : null,
        },
      },
      { upsert: true },
    );
  }

  // 13. Compliance Controls (9 across ISO 27001, SOC 2, NIST CSF)
  const controlDefs = [
    {
      framework: 'ISO_27001',
      controlCode: 'A.12.4.1',
      title: 'Event logging enabled across prod',
      owner: 'SRE',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'ISO_27001',
      controlCode: 'A.12.4.2',
      title: 'Protection of log information',
      owner: 'Security',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'ISO_27001',
      controlCode: 'A.9.4.2',
      title: 'Secure log-on procedures (MFA)',
      owner: 'IAM',
      status: 'IN_PROGRESS',
    },
    {
      framework: 'SOC_2',
      controlCode: 'CC6.1',
      title: 'Logical access security controls',
      owner: 'IAM',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'SOC_2',
      controlCode: 'CC7.2',
      title: 'Anomaly & event monitoring',
      owner: 'SOC',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'SOC_2',
      controlCode: 'CC7.4',
      title: 'Incident response testing',
      owner: 'SOC',
      status: 'IN_PROGRESS',
    },
    {
      framework: 'NIST_CSF',
      controlCode: 'DE.CM-1',
      title: 'Network monitored continuously',
      owner: 'NetSec',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'NIST_CSF',
      controlCode: 'RS.RP-1',
      title: 'Response plan executed during incidents',
      owner: 'SOC',
      status: 'IMPLEMENTED',
    },
    {
      framework: 'NIST_CSF',
      controlCode: 'PR.IP-12',
      title: 'Vulnerability management plan',
      owner: 'AppSec',
      status: 'EXCEPTION',
    },
  ] as const;
  for (const c of controlDefs) {
    await ComplianceControlModel.updateOne(
      { organizationId: orgId, framework: c.framework, controlCode: c.controlCode },
      { $setOnInsert: c },
      { upsert: true },
    );
  }

  // 14. Integrations (2), Reports (2), Replay Run (1), Audit Logs (8)
  await IntegrationModel.updateOne(
    { organizationId: orgId, name: 'SOC Slack Channel' },
    {
      $setOnInsert: {
        type: 'SLACK',
        endpointUrl: 'https://hooks.slack.com/services/T000/B000/XXXX',
        status: 'ACTIVE',
      },
    },
    { upsert: true },
  );
  await IntegrationModel.updateOne(
    { organizationId: orgId, name: 'Jira Security Board' },
    {
      $setOnInsert: {
        type: 'JIRA',
        endpointUrl: 'https://example.atlassian.net/rest/api/3/issue',
        status: 'ACTIVE',
      },
    },
    { upsert: true },
  );

  const reportCount = await ReportModel.countDocuments({ organizationId: orgId });
  if (reportCount === 0) {
    await ReportModel.insertMany([
      {
        organizationId: orgId,
        title: 'Weekly SOC Operations Snapshot',
        type: 'SOC_OPERATIONS',
        snapshot: {
          events: 120,
          alerts: 18,
          incidents: 10,
          activeSources: 6,
          openVulnerabilities: 6,
          implementedControls: 6,
        },
        generatedBy: 'owner@acme-security.example',
        generatedAt: daysAgo(1),
      },
      {
        organizationId: orgId,
        title: 'Executive Security Posture Review',
        type: 'EXECUTIVE_SUMMARY',
        snapshot: {
          events: 120,
          alerts: 18,
          incidents: 10,
          activeSources: 6,
          openVulnerabilities: 6,
          implementedControls: 6,
        },
        generatedBy: 'owner@acme-security.example',
        generatedAt: hoursAgo(2),
      },
    ]);
  }

  const rule101Id = ruleMap.get('RULE-101');
  if (rule101Id) {
    await ReplayRunModel.updateOne(
      { organizationId: orgId, runCode: 'RPL-4001' },
      {
        $setOnInsert: {
          ruleId: rule101Id,
          ruleCode: 'RULE-101',
          ruleName: 'Repeated Authentication Failures',
          ruleVersion: 3,
          baselineCondition: {
            conditionField: 'action',
            conditionOperator: 'CONTAINS',
            conditionValue: 'login_failed',
          },
          candidateCondition: {
            conditionField: 'action',
            conditionOperator: 'EQUALS',
            conditionValue: 'auth.login_failed',
          },
          windowHours: 168,
          eventsScanned: 120,
          baselineMatches: 15,
          candidateMatches: 15,
          deltaMatches: 0,
          latencyMs: 3.42,
          sampleMatches: [],
          sandboxIsolated: true,
          executedBy: 'owner@acme-security.example',
          executedAt: hoursAgo(1),
        },
      },
      { upsert: true },
    );
  }

  const auditActions = [
    {
      id: 'seed-aud-1',
      action: 'organization.created',
      resource: 'Organization',
      outcome: 'SUCCESS',
      h: 72,
    },
    {
      id: 'seed-aud-2',
      action: 'source.created',
      resource: 'DataSource',
      outcome: 'SUCCESS',
      h: 48,
    },
    {
      id: 'seed-aud-3',
      action: 'rule.published',
      resource: 'DetectionRule',
      outcome: 'SUCCESS',
      h: 36,
    },
    {
      id: 'seed-aud-4',
      action: 'incident.created',
      resource: 'Incident',
      outcome: 'SUCCESS',
      h: 12,
    },
    {
      id: 'seed-aud-5',
      action: 'auth.login_succeeded',
      resource: 'Session',
      outcome: 'SUCCESS',
      h: 4,
    },
    {
      id: 'seed-aud-6',
      action: 'replay.executed',
      resource: 'ReplayRun',
      outcome: 'SUCCESS',
      h: 1,
    },
    {
      id: 'seed-aud-7',
      action: 'auth.login_failed',
      resource: 'Session',
      outcome: 'FAILURE',
      h: 2,
    },
    {
      id: 'seed-aud-8',
      action: 'approval.approved',
      resource: 'ApprovalRequest',
      outcome: 'SUCCESS',
      h: 2,
    },
  ] as const;
  for (const au of auditActions) {
    await AuditLogModel.updateOne(
      { eventId: au.id },
      {
        $setOnInsert: {
          organizationId: orgId,
          actorId: acmeOwnerId,
          actorType: 'USER',
          action: au.action,
          resourceType: au.resource,
          resourceId: orgId.toString(),
          requestId: `seed-${au.id}`,
          outcome: au.outcome,
          ipAddress: '127.0.0.1',
          userAgent: 'cybershield-dev-seed',
          metadata: { seeded: true },
          occurredAt: hoursAgo(au.h),
        },
      },
      { upsert: true },
    );
  }

  logger.info(
    {
      organization: acmeOrg.slug,
      loginEmail: 'owner@acme-security.example',
      devPassword: process.env.DEV_SEED_PASSWORD ? '[from DEV_SEED_PASSWORD]' : devPassword,
      seededCounts: {
        users: seedUsers.length,
        sources: sourceDefs.length,
        assets: assetDefs.length,
        iocs: iocDefs.length,
        rules: ruleDefs.length,
        events: eventDocs.length,
        incidents: incidentDefs.length,
        alerts: alertDefs.length,
        evidence: evidenceDefs.length,
        vulnerabilities: vulnDefs.length,
        playbooks: pbDefs.length,
        approvals: approvalDefs.length,
        controls: controlDefs.length,
        auditLogs: auditActions.length,
      },
    },
    'Rich development dummy data seed completed',
  );
}

runSeed()
  .catch((error: unknown) => {
    logger.error({ err: error }, 'Development seed failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
