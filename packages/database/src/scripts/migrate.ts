import { loadDotEnv } from '@cybershield/config';
import { createLogger } from '@cybershield/logger';
import { ALL_PERMISSIONS, DEFAULT_ROLES, PERMISSION_DESCRIPTIONS } from '@cybershield/permissions';
import {
  AlertModel,
  ApiKeyModel,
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
  InvitationModel,
  MembershipModel,
  OrganizationModel,
  OutboxEventModel,
  PasswordResetTokenModel,
  PermissionModel,
  PlaybookModel,
  PlaybookRunModel,
  ReplayRunModel,
  ReportModel,
  RoleModel,
  SecurityEventModel,
  SessionModel,
  ThreatIndicatorModel,
  UserModel,
  VerificationTokenModel,
  VulnerabilityModel,
  connectDatabase,
  disconnectDatabase,
} from '../index';

loadDotEnv();
const logger = createLogger({
  name: 'cybershield-db-migrate',
  level: process.env.LOG_LEVEL ?? 'info',
});

async function runMigrate(): Promise<void> {
  const uri =
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/cybershield_dev?directConnection=true';
  const dbName = process.env.MONGODB_DB_NAME ?? 'cybershield_dev';

  await connectDatabase({ uri, dbName });
  logger.info({ dbName }, 'Connected to MongoDB for migration');

  // 1. Sync indexes for all implemented models (28 collections)
  const models = [
    UserModel,
    OrganizationModel,
    MembershipModel,
    RoleModel,
    PermissionModel,
    SessionModel,
    InvitationModel,
    VerificationTokenModel,
    PasswordResetTokenModel,
    AuditLogModel,
    ApiKeyModel,
    FeatureFlagModel,
    OutboxEventModel,
    IncidentModel,
    DataSourceModel,
    SecurityEventModel,
    AlertModel,
    DetectionRuleModel,
    EvidenceModel,
    ThreatIndicatorModel,
    AssetModel,
    VulnerabilityModel,
    PlaybookModel,
    PlaybookRunModel,
    ApprovalRequestModel,
    IntegrationModel,
    ReportModel,
    ComplianceControlModel,
    ReplayRunModel,
  ];
  for (const model of models) {
    await model.syncIndexes();
  }
  logger.info({ count: models.length }, 'Synchronized indexes for all MongoDB collections');

  // 2. Upsert canonical permissions
  for (const key of ALL_PERMISSIONS) {
    const category = key.split(':')[0] ?? 'general';
    await PermissionModel.updateOne(
      { key },
      {
        $set: {
          key,
          description: PERMISSION_DESCRIPTIONS[key],
          category,
        },
      },
      { upsert: true },
    );
  }
  logger.info({ count: ALL_PERMISSIONS.length }, 'Upserted canonical permissions');

  // 3. Upsert system default roles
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
  logger.info({ count: DEFAULT_ROLES.length }, 'Upserted system roles');
}

runMigrate()
  .catch((error: unknown) => {
    logger.error({ err: error }, 'Database migration failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
