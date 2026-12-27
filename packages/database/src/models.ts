import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type {
  ActorType,
  AuditOutcome,
  MembershipStatus,
  OrganizationStatus,
  UserStatus,
} from '@cybershield/types';

// --- 1. User ---
export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  fullName: string;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  isPlatformAdmin: boolean;
  lastLoginAt: Date | null;
  mfaEnabled: boolean; // Extension point only; not faked in Phase 0
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DISABLED'],
      default: 'PENDING_VERIFICATION',
      required: true,
    },
    emailVerifiedAt: { type: Date, default: null },
    isPlatformAdmin: { type: Boolean, default: false, required: true },
    lastLoginAt: { type: Date, default: null },
    mfaEnabled: { type: Boolean, default: false, required: true },
  },
  {
    timestamps: true,
    versionKey: '__v',
    optimisticConcurrency: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);
userSchema.index({ status: 1 });

// --- 2. Organization ---
export interface IOrganization extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  status: OrganizationStatus;
  dataRegion: 'us-east' | 'eu-west' | 'ap-south';
  retentionDays: number;
  storageMode: 'SHARED' | 'DEDICATED'; // Prepared for future dedicated tenant storage
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'PENDING_DELETION'],
      default: 'ACTIVE',
      required: true,
    },
    dataRegion: {
      type: String,
      enum: ['us-east', 'eu-west', 'ap-south'],
      default: 'us-east',
      required: true,
    },
    retentionDays: { type: Number, default: 90, min: 7, max: 2555, required: true },
    storageMode: { type: String, enum: ['SHARED', 'DEDICATED'], default: 'SHARED', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: '__v', optimisticConcurrency: true },
);
organizationSchema.index({ status: 1 });

// --- 3. Membership ---
export interface IMembership extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  roleKeys: string[];
  status: MembershipStatus;
  invitedBy: Types.ObjectId | null;
  joinedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IMembership>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    roleKeys: { type: [String], required: true, default: ['viewer'] },
    status: {
      type: String,
      enum: ['ACTIVE', 'INVITED', 'SUSPENDED', 'REMOVED'],
      default: 'ACTIVE',
      required: true,
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    joinedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: '__v', optimisticConcurrency: true },
);
membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, status: 1 });
membershipSchema.index({ organizationId: 1, status: 1 });

// --- 4. Role ---
export interface IRole extends Document {
  _id: Types.ObjectId;
  key: string;
  name: string;
  scope: 'PLATFORM' | 'ORGANIZATION';
  description: string;
  permissions: string[];
  isSystem: boolean;
  organizationId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    scope: { type: String, enum: ['PLATFORM', 'ORGANIZATION'], required: true },
    description: { type: String, required: true, default: '' },
    permissions: { type: [String], required: true, default: [] },
    isSystem: { type: Boolean, default: false, required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null },
  },
  { timestamps: true, versionKey: '__v' },
);
roleSchema.index({ key: 1, organizationId: 1 }, { unique: true });

// --- 5. Permission ---
export interface IPermission extends Document {
  _id: Types.ObjectId;
  key: string;
  description: string;
  category: string;
  createdAt: Date;
  updatedAt: Date;
}

const permissionSchema = new Schema<IPermission>(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, required: true },
    category: { type: String, required: true, trim: true },
  },
  { timestamps: true, versionKey: '__v' },
);

// --- 6. Session ---
export interface ISession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  activeOrganizationId: Types.ObjectId | null;
  refreshTokenHash: string;
  tokenFamily: string;
  previousTokenHashes: string[];
  userAgent: string;
  ipAddress: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    activeOrganizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null },
    refreshTokenHash: { type: String, required: true, select: false },
    tokenFamily: { type: String, required: true },
    previousTokenHashes: { type: [String], default: [], select: false },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: null },
    lastUsedAt: { type: Date, default: () => new Date(), required: true },
  },
  {
    timestamps: true,
    versionKey: '__v',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.refreshTokenHash;
        delete ret.previousTokenHashes;
        return ret;
      },
    },
  },
);
sessionSchema.index({ userId: 1, revokedAt: 1 });
sessionSchema.index({ tokenFamily: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// --- 7. Invitation ---
export interface IInvitation extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  email: string;
  roleKey: string;
  tokenHash: string;
  invitedBy: Types.ObjectId;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    roleKey: { type: String, required: true, trim: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED'],
      default: 'PENDING',
      required: true,
    },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: '__v' },
);
invitationSchema.index({ organizationId: 1, email: 1, status: 1 });
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// --- 8. VerificationToken ---
export interface IVerificationToken extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

const verificationTokenSchema = new Schema<IVerificationToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
verificationTokenSchema.index({ userId: 1 });
verificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// --- 9. PasswordResetToken ---
export interface IPasswordResetToken extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

const passwordResetTokenSchema = new Schema<IPasswordResetToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
passwordResetTokenSchema.index({ userId: 1 });
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// --- 10. AuditLog (append-oriented) ---
export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  eventId: string;
  organizationId: Types.ObjectId | null;
  actorId: string | null;
  actorType: ActorType;
  action: string;
  resourceType: string;
  resourceId: string | null;
  requestId: string;
  outcome: AuditOutcome;
  ipAddress: string;
  userAgent: string;
  metadata: Record<string, unknown>;
  occurredAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    eventId: { type: String, required: true, unique: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null },
    actorId: { type: String, default: null },
    actorType: {
      type: String,
      enum: ['USER', 'SERVICE_ACCOUNT', 'SYSTEM', 'API_KEY'],
      required: true,
    },
    action: { type: String, required: true, trim: true },
    resourceType: { type: String, required: true, trim: true },
    resourceId: { type: String, default: null },
    requestId: { type: String, required: true },
    outcome: { type: String, enum: ['SUCCESS', 'FAILURE', 'DENIED'], required: true },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
    occurredAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
auditLogSchema.index({ organizationId: 1, occurredAt: -1 });
auditLogSchema.index({ organizationId: 1, action: 1, occurredAt: -1 });
auditLogSchema.index({ actorId: 1, occurredAt: -1 });
auditLogSchema.index({ requestId: 1 });

// --- 11. ApiKey ---
export interface IApiKey extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: string[];
  createdBy: Types.ObjectId;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const apiKeySchema = new Schema<IApiKey>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    prefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true, select: false },
    scopes: { type: [String], default: [], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastUsedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: '__v',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.keyHash;
        return ret;
      },
    },
  },
);
apiKeySchema.index({ organizationId: 1, revokedAt: 1 });

// --- 12. FeatureFlag ---
export interface IFeatureFlag extends Document {
  _id: Types.ObjectId;
  key: string;
  description: string;
  enabled: boolean;
  organizationIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const featureFlagSchema = new Schema<IFeatureFlag>(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, default: '' },
    enabled: { type: Boolean, default: false, required: true },
    organizationIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true, versionKey: '__v' },
);

// --- 13. OutboxEvent (Transactional Outbox Pattern) ---
export interface IOutboxEvent extends Document {
  _id: Types.ObjectId;
  eventId: string;
  eventType: string;
  eventVersion: string;
  organizationId: Types.ObjectId | null;
  correlationId: string;
  actorId: string | null;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'PUBLISHED' | 'FAILED';
  attempts: number;
  lastError: string | null;
  publishedAt: Date | null;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const outboxEventSchema = new Schema<IOutboxEvent>(
  {
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    eventVersion: { type: String, default: '1.0', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null },
    correlationId: { type: String, required: true },
    actorId: { type: String, default: null },
    payload: { type: Schema.Types.Mixed, required: true, default: {} },
    status: {
      type: String,
      enum: ['PENDING', 'PUBLISHED', 'FAILED'],
      default: 'PENDING',
      required: true,
    },
    attempts: { type: Number, default: 0, required: true },
    lastError: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    occurredAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: true, versionKey: '__v' },
);
outboxEventSchema.index({ status: 1, occurredAt: 1 });
outboxEventSchema.index({ organizationId: 1, eventType: 1 });

// Model exports (safe for hot reload / repeated imports)
export const UserModel: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>('User', userSchema);
export const OrganizationModel: Model<IOrganization> =
  mongoose.models.Organization ?? mongoose.model<IOrganization>('Organization', organizationSchema);
export const MembershipModel: Model<IMembership> =
  mongoose.models.Membership ?? mongoose.model<IMembership>('Membership', membershipSchema);
export const RoleModel: Model<IRole> =
  mongoose.models.Role ?? mongoose.model<IRole>('Role', roleSchema);
export const PermissionModel: Model<IPermission> =
  mongoose.models.Permission ?? mongoose.model<IPermission>('Permission', permissionSchema);
export const SessionModel: Model<ISession> =
  mongoose.models.Session ?? mongoose.model<ISession>('Session', sessionSchema);
export const InvitationModel: Model<IInvitation> =
  mongoose.models.Invitation ?? mongoose.model<IInvitation>('Invitation', invitationSchema);
export const VerificationTokenModel: Model<IVerificationToken> =
  mongoose.models.VerificationToken ??
  mongoose.model<IVerificationToken>('VerificationToken', verificationTokenSchema);
export const PasswordResetTokenModel: Model<IPasswordResetToken> =
  mongoose.models.PasswordResetToken ??
  mongoose.model<IPasswordResetToken>('PasswordResetToken', passwordResetTokenSchema);
export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog ?? mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
export const ApiKeyModel: Model<IApiKey> =
  mongoose.models.ApiKey ?? mongoose.model<IApiKey>('ApiKey', apiKeySchema);
export const FeatureFlagModel: Model<IFeatureFlag> =
  mongoose.models.FeatureFlag ?? mongoose.model<IFeatureFlag>('FeatureFlag', featureFlagSchema);
export const OutboxEventModel: Model<IOutboxEvent> =
  mongoose.models.OutboxEvent ?? mongoose.model<IOutboxEvent>('OutboxEvent', outboxEventSchema);

// --- 14. Incident (Case Management — INC-01) ---
export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type IncidentStatus =
  'OPEN' | 'TRIAGE' | 'INVESTIGATING' | 'CONTAINED' | 'ERADICATED' | 'RECOVERED' | 'CLOSED';

export interface IIncident extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  incidentCode: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  ownerId: Types.ObjectId | null;
  ownerName: string | null;
  slaDueAt: Date | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const incidentSchema = new Schema<IIncident>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    incidentCode: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'MEDIUM',
      required: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'TRIAGE', 'INVESTIGATING', 'CONTAINED', 'ERADICATED', 'RECOVERED', 'CLOSED'],
      default: 'OPEN',
      required: true,
    },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ownerName: { type: String, default: null },
    slaDueAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: '__v', optimisticConcurrency: true },
);
incidentSchema.index({ organizationId: 1, incidentCode: 1 }, { unique: true });
incidentSchema.index({ organizationId: 1, status: 1, severity: 1, updatedAt: -1 });
incidentSchema.index({ organizationId: 1, createdAt: -1 });

export const IncidentModel: Model<IIncident> =
  mongoose.models.Incident ?? mongoose.model<IIncident>('Incident', incidentSchema);

// --- 15. DataSource (ING-01) ---
export interface IDataSource extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  type: 'HTTP_JSON' | 'NODE_SDK' | 'LINUX_FLUENT_BIT' | 'NGINX' | 'SYSLOG_TLS' | 'CLOUD_AUDIT';
  description: string;
  status: 'ACTIVE' | 'REVOKED' | 'DISCONNECTED';
  keyPrefix: string;
  keyHash: string;
  lastHeartbeatAt: Date | null;
  eventsIngestedCount: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const dataSourceSchema = new Schema<IDataSource>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: {
      type: String,
      enum: ['HTTP_JSON', 'NODE_SDK', 'LINUX_FLUENT_BIT', 'NGINX', 'SYSLOG_TLS', 'CLOUD_AUDIT'],
      default: 'HTTP_JSON',
      required: true,
    },
    description: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED', 'DISCONNECTED'],
      default: 'ACTIVE',
      required: true,
    },
    keyPrefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true, select: false },
    lastHeartbeatAt: { type: Date, default: null },
    eventsIngestedCount: { type: Number, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    versionKey: '__v',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.keyHash;
        return ret;
      },
    },
  },
);
dataSourceSchema.index({ organizationId: 1, status: 1 });

// --- 16. SecurityEvent (ING-02 / HNT-01) ---
export interface ISecurityEvent extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  sourceId: Types.ObjectId | null;
  eventId: string;
  category: string;
  action: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'UNKNOWN';
  severity: IncidentSeverity;
  actorId: string | null;
  sourceIp: string | null;
  destinationIp: string | null;
  message: string;
  attributes: Record<string, unknown>;
  eventTime: Date;
  receivedAt: Date;
}

const securityEventSchema = new Schema<ISecurityEvent>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: 'DataSource', default: null },
    eventId: { type: String, required: true, trim: true },
    category: { type: String, required: true, default: 'application' },
    action: { type: String, required: true, trim: true },
    outcome: {
      type: String,
      enum: ['SUCCESS', 'FAILURE', 'UNKNOWN'],
      default: 'SUCCESS',
      required: true,
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'INFO',
      required: true,
    },
    actorId: { type: String, default: null },
    sourceIp: { type: String, default: null },
    destinationIp: { type: String, default: null },
    message: { type: String, default: '' },
    attributes: { type: Schema.Types.Mixed, default: {} },
    eventTime: { type: Date, default: () => new Date(), required: true },
    receivedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
securityEventSchema.index({ organizationId: 1, sourceId: 1, eventId: 1 }, { unique: true });
securityEventSchema.index({ organizationId: 1, eventTime: -1 });
securityEventSchema.index({ organizationId: 1, severity: 1, eventTime: -1 });
securityEventSchema.index(
  { organizationId: 1, action: 'text', message: 'text', actorId: 'text', sourceIp: 'text' },
  { name: 'security_event_tenant_text_search' },
);

// --- 17. Alert (ALT-01) ---
export interface IAlert extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  alertCode: string;
  ruleId: Types.ObjectId | null;
  title: string;
  severity: IncidentSeverity;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'CLOSED' | 'FALSE_POSITIVE';
  riskScore: number;
  sourceIp: string | null;
  assigneeName: string | null;
  linkedIncidentId: Types.ObjectId | null;
  eventCount: number;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    alertCode: { type: String, required: true, trim: true },
    ruleId: { type: Schema.Types.ObjectId, ref: 'DetectionRule', default: null },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'MEDIUM',
      required: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'INVESTIGATING', 'CLOSED', 'FALSE_POSITIVE'],
      default: 'OPEN',
      required: true,
    },
    riskScore: { type: Number, default: 50, min: 0, max: 100, required: true },
    sourceIp: { type: String, default: null },
    assigneeName: { type: String, default: null },
    linkedIncidentId: { type: Schema.Types.ObjectId, ref: 'Incident', default: null },
    eventCount: { type: Number, default: 1, required: true },
    lastSeenAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: true, versionKey: '__v', optimisticConcurrency: true },
);
alertSchema.index({ organizationId: 1, alertCode: 1 }, { unique: true });
alertSchema.index({ organizationId: 1, status: 1, severity: 1, lastSeenAt: -1 });

// --- 18. DetectionRule (DET-01 / DET-02) ---
export interface IDetectionRule extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  ruleCode: string;
  name: string;
  description: string;
  severity: IncidentSeverity;
  status: 'DRAFT' | 'ENABLED' | 'DISABLED';
  conditionField: string;
  conditionOperator: 'EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'EXISTS';
  conditionValue: string;
  version: number;
  hitCount: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const detectionRuleSchema = new Schema<IDetectionRule>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    ruleCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, default: '', maxlength: 1000 },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'MEDIUM',
      required: true,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ENABLED', 'DISABLED'],
      default: 'DRAFT',
      required: true,
    },
    conditionField: { type: String, required: true, default: 'action' },
    conditionOperator: {
      type: String,
      enum: ['EQUALS', 'CONTAINS', 'GREATER_THAN', 'EXISTS'],
      default: 'CONTAINS',
      required: true,
    },
    conditionValue: { type: String, required: true },
    version: { type: Number, default: 1, required: true },
    hitCount: { type: Number, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: '__v', optimisticConcurrency: true },
);
detectionRuleSchema.index({ organizationId: 1, ruleCode: 1 }, { unique: true });
detectionRuleSchema.index({ organizationId: 1, status: 1 });

export const DataSourceModel: Model<IDataSource> =
  mongoose.models.DataSource ?? mongoose.model<IDataSource>('DataSource', dataSourceSchema);
export const SecurityEventModel: Model<ISecurityEvent> =
  mongoose.models.SecurityEvent ??
  mongoose.model<ISecurityEvent>('SecurityEvent', securityEventSchema);
export const AlertModel: Model<IAlert> =
  mongoose.models.Alert ?? mongoose.model<IAlert>('Alert', alertSchema);
export const DetectionRuleModel: Model<IDetectionRule> =
  mongoose.models.DetectionRule ??
  mongoose.model<IDetectionRule>('DetectionRule', detectionRuleSchema);

// --- 19. Evidence (FOR-01) ---
export interface IEvidence extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  evidenceCode: string;
  title: string;
  source: string;
  sha256Digest: string;
  sizeBytes: number;
  legalHold: boolean;
  collectedBy: Types.ObjectId;
  collectedAt: Date;
}

const evidenceSchema = new Schema<IEvidence>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    evidenceCode: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    source: { type: String, required: true, trim: true, maxlength: 120 },
    sha256Digest: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    legalHold: { type: Boolean, default: false, required: true },
    collectedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    collectedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
evidenceSchema.index({ organizationId: 1, evidenceCode: 1 }, { unique: true });

// --- 20. ThreatIndicator / IOC (INT-01) ---
export interface IThreatIndicator extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  type: 'IP' | 'DOMAIN' | 'URL' | 'HASH';
  value: string;
  confidence: number;
  source: string;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const threatIndicatorSchema = new Schema<IThreatIndicator>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    type: { type: String, enum: ['IP', 'DOMAIN', 'URL', 'HASH'], required: true },
    value: { type: String, required: true, trim: true, maxlength: 512 },
    confidence: { type: Number, default: 70, min: 0, max: 100, required: true },
    source: { type: String, default: 'manual', required: true },
    notes: { type: String, default: '', maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: '__v' },
);
threatIndicatorSchema.index({ organizationId: 1, type: 1, value: 1 }, { unique: true });

export const EvidenceModel: Model<IEvidence> =
  mongoose.models.Evidence ?? mongoose.model<IEvidence>('Evidence', evidenceSchema);
export const ThreatIndicatorModel: Model<IThreatIndicator> =
  mongoose.models.ThreatIndicator ??
  mongoose.model<IThreatIndicator>('ThreatIndicator', threatIndicatorSchema);

// --- 21. Asset (AST-01) ---
export interface IAsset extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  hostname: string;
  ipAddress: string;
  type: string;
  environment: string;
  criticality: string;
  owner: string;
  createdAt: Date;
  updatedAt: Date;
}

const assetSchema = new Schema<IAsset>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    hostname: { type: String, required: true, trim: true },
    ipAddress: { type: String, default: '' },
    type: { type: String, default: 'SERVER', required: true },
    environment: { type: String, default: 'PROD', required: true },
    criticality: { type: String, default: 'MEDIUM', required: true },
    owner: { type: String, default: '' },
  },
  { timestamps: true, versionKey: '__v' },
);
assetSchema.index({ organizationId: 1, hostname: 1 }, { unique: true });

// --- 22. Vulnerability (EXP-01) ---
export interface IVulnerability extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  cveId: string;
  title: string;
  severity: IncidentSeverity;
  assetHostname: string;
  cvssScore: number;
  status: 'OPEN' | 'IN_PROGRESS' | 'MITIGATED' | 'ACCEPTED_RISK' | 'CLOSED';
  createdAt: Date;
  updatedAt: Date;
}

const vulnerabilitySchema = new Schema<IVulnerability>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    cveId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'HIGH',
      required: true,
    },
    assetHostname: { type: String, default: '' },
    cvssScore: { type: Number, default: 7.0, min: 0, max: 10 },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'MITIGATED', 'ACCEPTED_RISK', 'CLOSED'],
      default: 'OPEN',
      required: true,
    },
  },
  { timestamps: true, versionKey: '__v' },
);
vulnerabilitySchema.index({ organizationId: 1, cveId: 1, assetHostname: 1 });

// --- 23. Playbook (SOAR-01) ---
export interface IPlaybook extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  description: string;
  trigger: string;
  actionType: string;
  mode: 'DRY_RUN' | 'APPROVAL_REQUIRED';
  enabled: boolean;
  runCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const playbookSchema = new Schema<IPlaybook>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    trigger: { type: String, default: 'MANUAL', required: true },
    actionType: { type: String, default: 'NOTIFY', required: true },
    mode: {
      type: String,
      enum: ['DRY_RUN', 'APPROVAL_REQUIRED'],
      default: 'DRY_RUN',
      required: true,
    },
    enabled: { type: Boolean, default: true, required: true },
    runCount: { type: Number, default: 0, required: true },
  },
  { timestamps: true, versionKey: '__v' },
);
playbookSchema.index({ organizationId: 1, name: 1 });

// --- 24. PlaybookRun (SOAR-01) ---
export interface IPlaybookRun extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  playbookId: Types.ObjectId;
  playbookName: string;
  mode: 'DRY_RUN' | 'APPROVAL_REQUIRED';
  status: 'SIMULATED' | 'AWAITING_APPROVAL' | 'CANCELLED';
  triggeredBy: string;
  summary: string;
  startedAt: Date;
}

const playbookRunSchema = new Schema<IPlaybookRun>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    playbookId: { type: Schema.Types.ObjectId, ref: 'Playbook', required: true },
    playbookName: { type: String, required: true },
    mode: { type: String, enum: ['DRY_RUN', 'APPROVAL_REQUIRED'], required: true },
    status: { type: String, enum: ['SIMULATED', 'AWAITING_APPROVAL', 'CANCELLED'], required: true },
    triggeredBy: { type: String, required: true },
    summary: { type: String, required: true },
    startedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
playbookRunSchema.index({ organizationId: 1, startedAt: -1 });

// --- 25. ApprovalRequest (SOAR-02) ---
export interface IApprovalRequest extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  title: string;
  actionType: string;
  targetScope: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  requestedBy: string;
  decidedBy: string | null;
  decisionNote: string;
  decidedAt: Date | null;
  createdAt: Date;
}

const approvalRequestSchema = new Schema<IApprovalRequest>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: true },
    actionType: { type: String, required: true },
    targetScope: { type: String, required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'DENIED'],
      default: 'PENDING',
      required: true,
    },
    requestedBy: { type: String, required: true },
    decidedBy: { type: String, default: null },
    decisionNote: { type: String, default: '' },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: '__v' },
);
approvalRequestSchema.index({ organizationId: 1, status: 1, createdAt: -1 });

// --- 26. Integration (ADM-03) ---
export interface IIntegration extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  type: string;
  endpointUrl: string;
  status: 'ACTIVE' | 'DISABLED';
  createdAt: Date;
}

const integrationSchema = new Schema<IIntegration>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    endpointUrl: { type: String, required: true },
    status: { type: String, enum: ['ACTIVE', 'DISABLED'], default: 'ACTIVE', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: '__v' },
);
integrationSchema.index({ organizationId: 1, name: 1 });

// --- 27. Report (RPT-01) ---
export interface IReport extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  title: string;
  type: string;
  snapshot: Record<string, unknown>;
  generatedBy: string;
  generatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: true },
    type: { type: String, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true, default: {} },
    generatedBy: { type: String, required: true },
    generatedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
reportSchema.index({ organizationId: 1, generatedAt: -1 });

// --- 28. ComplianceControl (GOV-01) ---
export interface IComplianceControl extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  framework: 'ISO_27001' | 'SOC_2' | 'NIST_CSF';
  controlCode: string;
  title: string;
  owner: string;
  status: 'NOT_ASSESSED' | 'IN_PROGRESS' | 'IMPLEMENTED' | 'EXCEPTION';
  evidenceNote: string;
  updatedAt: Date;
}

const complianceControlSchema = new Schema<IComplianceControl>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    framework: { type: String, enum: ['ISO_27001', 'SOC_2', 'NIST_CSF'], required: true },
    controlCode: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    owner: { type: String, default: '' },
    status: {
      type: String,
      enum: ['NOT_ASSESSED', 'IN_PROGRESS', 'IMPLEMENTED', 'EXCEPTION'],
      default: 'NOT_ASSESSED',
      required: true,
    },
    evidenceNote: { type: String, default: '' },
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: '__v' },
);
complianceControlSchema.index(
  { organizationId: 1, framework: 1, controlCode: 1 },
  { unique: true },
);

export const AssetModel: Model<IAsset> =
  mongoose.models.Asset ?? mongoose.model<IAsset>('Asset', assetSchema);
export const VulnerabilityModel: Model<IVulnerability> =
  mongoose.models.Vulnerability ??
  mongoose.model<IVulnerability>('Vulnerability', vulnerabilitySchema);
export const PlaybookModel: Model<IPlaybook> =
  mongoose.models.Playbook ?? mongoose.model<IPlaybook>('Playbook', playbookSchema);
export const PlaybookRunModel: Model<IPlaybookRun> =
  mongoose.models.PlaybookRun ?? mongoose.model<IPlaybookRun>('PlaybookRun', playbookRunSchema);
export const ApprovalRequestModel: Model<IApprovalRequest> =
  mongoose.models.ApprovalRequest ??
  mongoose.model<IApprovalRequest>('ApprovalRequest', approvalRequestSchema);
export const IntegrationModel: Model<IIntegration> =
  mongoose.models.Integration ?? mongoose.model<IIntegration>('Integration', integrationSchema);
export const ReportModel: Model<IReport> =
  mongoose.models.Report ?? mongoose.model<IReport>('Report', reportSchema);
export const ComplianceControlModel: Model<IComplianceControl> =
  mongoose.models.ComplianceControl ??
  mongoose.model<IComplianceControl>('ComplianceControl', complianceControlSchema);

// --- 29. ReplayRun (DET-02 — Detection Replay Lab) ---
export interface IReplayRunCondition {
  conditionField: string;
  conditionOperator: 'EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'EXISTS';
  conditionValue: string;
}

export interface IReplayRun extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  runCode: string;
  ruleId: Types.ObjectId;
  ruleCode: string;
  ruleName: string;
  ruleVersion: number;
  baselineCondition: IReplayRunCondition;
  candidateCondition: IReplayRunCondition | null;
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
}

const replayConditionSubSchema = new Schema<IReplayRunCondition>(
  {
    conditionField: { type: String, required: true },
    conditionOperator: {
      type: String,
      enum: ['EQUALS', 'CONTAINS', 'GREATER_THAN', 'EXISTS'],
      required: true,
    },
    conditionValue: { type: String, required: true },
  },
  { _id: false },
);

const replaySampleMatchSubSchema = new Schema(
  {
    eventId: { type: String, required: true },
    action: { type: String, required: true },
    severity: { type: String, required: true },
    sourceIp: { type: String, default: null },
    eventTime: { type: Date, required: true },
    matchedBy: { type: String, enum: ['BASELINE', 'CANDIDATE', 'BOTH'], required: true },
  },
  { _id: false },
);

const replayRunSchema = new Schema<IReplayRun>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    runCode: { type: String, required: true, trim: true },
    ruleId: { type: Schema.Types.ObjectId, ref: 'DetectionRule', required: true },
    ruleCode: { type: String, required: true },
    ruleName: { type: String, required: true },
    ruleVersion: { type: Number, required: true },
    baselineCondition: { type: replayConditionSubSchema, required: true },
    candidateCondition: { type: replayConditionSubSchema, default: null },
    windowHours: { type: Number, required: true },
    eventsScanned: { type: Number, required: true },
    baselineMatches: { type: Number, required: true },
    candidateMatches: { type: Number, default: null },
    deltaMatches: { type: Number, default: null },
    latencyMs: { type: Number, required: true },
    sampleMatches: { type: [replaySampleMatchSubSchema], default: [] },
    sandboxIsolated: { type: Boolean, default: true, required: true },
    executedBy: { type: String, required: true },
    executedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: false, versionKey: false },
);
replayRunSchema.index({ organizationId: 1, runCode: 1 }, { unique: true });
replayRunSchema.index({ organizationId: 1, executedAt: -1 });
replayRunSchema.index({ organizationId: 1, ruleId: 1 });

export const ReplayRunModel: Model<IReplayRun> =
  mongoose.models.ReplayRun ?? mongoose.model<IReplayRun>('ReplayRun', replayRunSchema);
