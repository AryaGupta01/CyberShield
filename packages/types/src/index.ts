export interface ApiMeta {
  requestId: string;
  timestamp?: string;
  pagination?: PaginationMeta;
  cursor?: CursorPaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CursorPaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'TOKEN_EXPIRED'
  | 'INVALID_TOKEN'
  | 'TOKEN_REUSE_DETECTED'
  | 'FORBIDDEN'
  | 'TENANT_CONTEXT_REQUIRED'
  | 'TENANT_ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'CSRF_INVALID'
  | 'PAYLOAD_TOO_LARGE'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details: ApiErrorDetail[];
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorBody;
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface DomainEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  eventVersion: string;
  organizationId: string | null;
  occurredAt: string;
  correlationId: string;
  causationId?: string;
  actorId?: string;
  payload: TPayload;
}

export type ActorType = 'USER' | 'SERVICE_ACCOUNT' | 'SYSTEM' | 'API_KEY';

export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'DENIED';

export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'DISABLED';

export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_DELETION';

export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REMOVED';

export type SeverityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  sessionId: string;
  isPlatformAdmin: boolean;
  organizationId?: string;
  roleKeys?: string[];
  permissions?: string[];
}

export interface TenantContext {
  organizationId: string;
  membershipId: string;
  roleKeys: string[];
  permissions: string[];
}

export interface HealthCheckStatus {
  status: 'ok' | 'degraded' | 'down';
  version: string;
  uptimeSeconds: number;
  checks?: Record<string, 'ok' | 'down' | 'disabled'>;
}

export interface FoundationEventTypes {
  USER_REGISTERED: 'user.registered';
  ORGANIZATION_CREATED: 'organization.created';
  MEMBER_INVITED: 'member.invited';
  SESSION_REVOKED: 'session.revoked';
}

export const FOUNDATION_EVENTS: FoundationEventTypes = {
  USER_REGISTERED: 'user.registered',
  ORGANIZATION_CREATED: 'organization.created',
  MEMBER_INVITED: 'member.invited',
  SESSION_REVOKED: 'session.revoked',
};

