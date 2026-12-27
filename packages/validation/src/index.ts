import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character hex identifier');

export const emailSchema = z.string().trim().toLowerCase().email('Invalid email address').max(254);

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(64, 'Slug must not exceed 64 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain only lowercase letters, numbers, and hyphens',
  );

export const registerRequestSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  organizationName: z.string().trim().min(2).max(100).optional(),
});

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const verifyEmailRequestSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token').max(256),
});

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});

export const resetPasswordRequestSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token').max(256),
  newPassword: passwordSchema,
});

export const selectOrganizationSchema = z.object({
  organizationId: objectIdSchema,
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required').max(100),
  slug: slugSchema.optional(),
  dataRegion: z.enum(['us-east', 'eu-west', 'ap-south']).default('us-east'),
  retentionDays: z.number().int().min(7).max(2555).default(90),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  dataRegion: z.enum(['us-east', 'eu-west', 'ap-south']).optional(),
  retentionDays: z.number().int().min(7).max(2555).optional(),
});

export const inviteMemberSchema = z.object({
  email: emailSchema,
  roleKey: z.string().trim().min(2).max(64),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const cursorPaginationQuerySchema = z.object({
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const auditQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(120).optional(),
  outcome: z.enum(['SUCCESS', 'FAILURE', 'DENIED']).optional(),
  resourceType: z.string().trim().max(80).optional(),
});

export const incidentSeveritySchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']);

export const incidentStatusSchema = z.enum([
  'OPEN',
  'TRIAGE',
  'INVESTIGATING',
  'CONTAINED',
  'ERADICATED',
  'RECOVERED',
  'CLOSED',
]);

export const createIncidentSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().max(4000).optional().default(''),
  severity: incidentSeveritySchema.default('MEDIUM'),
  status: incidentStatusSchema.optional().default('OPEN'),
  slaHours: z.coerce.number().int().min(1).max(720).optional().default(24),
});

export const updateIncidentSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(4000).optional(),
  severity: incidentSeveritySchema.optional(),
  status: incidentStatusSchema.optional(),
  ownerId: objectIdSchema.nullable().optional(),
  ownerName: z.string().trim().max(100).nullable().optional(),
});

export const incidentQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: incidentStatusSchema.optional(),
  severity: incidentSeveritySchema.optional(),
});

// --- Data Sources (ING-01) ---
export const dataSourceTypeSchema = z.enum([
  'HTTP_JSON',
  'NODE_SDK',
  'LINUX_FLUENT_BIT',
  'NGINX',
  'SYSLOG_TLS',
  'CLOUD_AUDIT',
]);

export const createDataSourceSchema = z.object({
  name: z.string().trim().min(2, 'Source name is required').max(100),
  type: dataSourceTypeSchema.default('HTTP_JSON'),
  description: z.string().trim().max(500).optional().default(''),
});

// --- Security Events (ING-02 / HNT-01) ---
export const ingestEventSchema = z.object({
  eventId: z.string().trim().min(1).max(128).optional(),
  sourceId: objectIdSchema.optional(),
  category: z.string().trim().min(1).max(64).default('application'),
  action: z.string().trim().min(1).max(120),
  outcome: z.enum(['SUCCESS', 'FAILURE', 'UNKNOWN']).default('SUCCESS'),
  severity: incidentSeveritySchema.default('INFO'),
  actorId: z.string().trim().max(120).optional(),
  sourceIp: z.string().trim().max(64).optional(),
  destinationIp: z.string().trim().max(64).optional(),
  message: z.string().trim().max(2000).default(''),
  attributes: z.record(z.unknown()).optional().default({}),
  eventTime: z.string().datetime().optional(),
});

export const eventQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  severity: incidentSeveritySchema.optional(),
  category: z.string().trim().max(64).optional(),
  sourceId: objectIdSchema.optional(),
});

// --- Alerts (ALT-01) ---
export const alertStatusSchema = z.enum([
  'OPEN',
  'ACKNOWLEDGED',
  'INVESTIGATING',
  'CLOSED',
  'FALSE_POSITIVE',
]);

export const createAlertSchema = z.object({
  title: z.string().trim().min(3).max(200),
  severity: incidentSeveritySchema.default('MEDIUM'),
  riskScore: z.coerce.number().int().min(0).max(100).optional().default(50),
  sourceIp: z.string().trim().max(64).optional(),
});

export const updateAlertSchema = z.object({
  status: alertStatusSchema.optional(),
  assigneeName: z.string().trim().max(100).nullable().optional(),
});

export const alertQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: alertStatusSchema.optional(),
  severity: incidentSeveritySchema.optional(),
});

// --- Detection Rules (DET-01 / DET-02) ---
export const ruleStatusSchema = z.enum(['DRAFT', 'ENABLED', 'DISABLED']);
export const ruleOperatorSchema = z.enum(['EQUALS', 'CONTAINS', 'GREATER_THAN', 'EXISTS']);

export const createRuleSchema = z.object({
  name: z.string().trim().min(3).max(150),
  description: z.string().trim().max(1000).optional().default(''),
  severity: incidentSeveritySchema.default('MEDIUM'),
  conditionField: z.string().trim().min(1).max(80).default('action'),
  conditionOperator: ruleOperatorSchema.default('CONTAINS'),
  conditionValue: z.string().trim().min(1).max(200),
});

export const updateRuleSchema = z.object({
  name: z.string().trim().min(3).max(150).optional(),
  description: z.string().trim().max(1000).optional(),
  severity: incidentSeveritySchema.optional(),
  status: ruleStatusSchema.optional(),
  conditionField: z.string().trim().min(1).max(80).optional(),
  conditionOperator: ruleOperatorSchema.optional(),
  conditionValue: z.string().trim().min(1).max(200).optional(),
});

export const ruleQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: ruleStatusSchema.optional(),
  severity: incidentSeveritySchema.optional(),
});

// --- API Keys (ADM-01) ---
export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, 'Key name is required').max(100),
  scopes: z.array(z.string().trim().min(1).max(64)).default(['logs:read']),
});

// --- Evidence Vault (FOR-01) ---
export const createEvidenceSchema = z.object({
  title: z.string().trim().min(3).max(200),
  source: z.string().trim().min(2).max(120),
  content: z.string().min(1, 'Evidence payload is required').max(10000),
  legalHold: z.boolean().optional().default(false),
});

// --- Threat Intelligence IOCs (INT-01) ---
export const iocTypeSchema = z.enum(['IP', 'DOMAIN', 'URL', 'HASH']);

export const createIocSchema = z.object({
  type: iocTypeSchema,
  value: z.string().trim().min(2).max(512),
  confidence: z.coerce.number().int().min(0).max(100).default(70),
  source: z.string().trim().min(1).max(120).default('manual'),
  notes: z.string().trim().max(1000).optional().default(''),
});

// --- Assets (AST-01) ---
export const createAssetSchema = z.object({
  hostname: z.string().trim().min(2).max(150),
  ipAddress: z.string().trim().max(64).optional().default(''),
  type: z
    .enum(['SERVER', 'WORKSTATION', 'CONTAINER', 'CLOUD_SERVICE', 'NETWORK_DEVICE'])
    .default('SERVER'),
  environment: z.enum(['PROD', 'STAGING', 'DEV']).default('PROD'),
  criticality: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
  owner: z.string().trim().max(100).optional().default(''),
});

// --- Vulnerabilities (EXP-01) ---
export const createVulnerabilitySchema = z.object({
  cveId: z.string().trim().min(4).max(64),
  title: z.string().trim().min(3).max(200),
  severity: incidentSeveritySchema.default('HIGH'),
  assetHostname: z.string().trim().max(150).optional().default(''),
  cvssScore: z.coerce.number().min(0).max(10).default(7.0),
});

export const updateVulnerabilitySchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'MITIGATED', 'ACCEPTED_RISK', 'CLOSED']),
});

// --- Playbooks & Approvals (SOAR-01 / SOAR-02) ---
export const createPlaybookSchema = z.object({
  name: z.string().trim().min(3).max(150),
  description: z.string().trim().max(1000).optional().default(''),
  trigger: z.enum(['MANUAL', 'ALERT_CREATED', 'INCIDENT_CREATED']).default('MANUAL'),
  actionType: z
    .enum(['NOTIFY', 'CREATE_TICKET', 'ENRICH_IOC', 'CONTAINMENT_APPROVAL'])
    .default('NOTIFY'),
  mode: z.enum(['DRY_RUN', 'APPROVAL_REQUIRED']).default('DRY_RUN'),
});

export const createApprovalSchema = z.object({
  title: z.string().trim().min(3).max(200),
  actionType: z.string().trim().min(2).max(100),
  targetScope: z.string().trim().min(2).max(200),
  reason: z.string().trim().min(3).max(1000),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'DENIED']),
  note: z.string().trim().max(500).optional().default(''),
});

// --- Integrations (ADM-03) ---
export const createIntegrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(['SLACK', 'TEAMS', 'JIRA', 'EMAIL', 'WEBHOOK']).default('WEBHOOK'),
  endpointUrl: z.string().trim().url('Must be a valid HTTP/HTTPS URL').max(500),
});

// --- Reports (RPT-01) ---
export const createReportSchema = z.object({
  title: z.string().trim().min(3).max(150),
  type: z
    .enum(['EXECUTIVE_SUMMARY', 'SOC_OPERATIONS', 'COMPLIANCE_SNAPSHOT'])
    .default('SOC_OPERATIONS'),
});

// --- Compliance Controls (GOV-01) ---
export const createControlSchema = z.object({
  framework: z.enum(['ISO_27001', 'SOC_2', 'NIST_CSF']),
  controlCode: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(200),
  owner: z.string().trim().max(100).optional().default(''),
  status: z
    .enum(['NOT_ASSESSED', 'IN_PROGRESS', 'IMPLEMENTED', 'EXCEPTION'])
    .default('NOT_ASSESSED'),
});

export const updateControlSchema = z.object({
  status: z.enum(['NOT_ASSESSED', 'IN_PROGRESS', 'IMPLEMENTED', 'EXCEPTION']),
  evidenceNote: z.string().trim().max(1000).optional(),
});

// --- Detection Replay Lab (DET-02) ---
export const replayCandidateConditionSchema = z.object({
  conditionField: z.string().trim().min(1).max(80),
  conditionOperator: ruleOperatorSchema,
  conditionValue: z.string().trim().min(1).max(200),
});

export const createReplayRunSchema = z.object({
  ruleId: objectIdSchema,
  candidateCondition: replayCandidateConditionSchema.optional(),
  windowHours: z.coerce.number().int().min(1).max(720).default(168),
  sampleLimit: z.coerce.number().int().min(10).max(500).default(200),
});

export type CreateReplayRunRequest = z.infer<typeof createReplayRunSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;
export type CreateOrganizationRequest = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationRequest = z.infer<typeof updateOrganizationSchema>;
export type InviteMemberRequest = z.infer<typeof inviteMemberSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
export type CreateIncidentRequest = z.infer<typeof createIncidentSchema>;
export type UpdateIncidentRequest = z.infer<typeof updateIncidentSchema>;
export type IncidentQuery = z.infer<typeof incidentQuerySchema>;
export type CreateDataSourceRequest = z.infer<typeof createDataSourceSchema>;
export type IngestEventRequest = z.infer<typeof ingestEventSchema>;
export type EventQuery = z.infer<typeof eventQuerySchema>;
export type CreateAlertRequest = z.infer<typeof createAlertSchema>;
export type UpdateAlertRequest = z.infer<typeof updateAlertSchema>;
export type AlertQuery = z.infer<typeof alertQuerySchema>;
export type CreateRuleRequest = z.infer<typeof createRuleSchema>;
export type UpdateRuleRequest = z.infer<typeof updateRuleSchema>;
export type RuleQuery = z.infer<typeof ruleQuerySchema>;
