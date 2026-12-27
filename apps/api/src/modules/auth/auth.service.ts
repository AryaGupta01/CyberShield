import crypto from 'crypto';
import type { ApiEnv } from '@cybershield/config';
import {
  MembershipModel,
  OrganizationModel,
  OutboxEventModel,
  PasswordResetTokenModel,
  SessionModel,
  UserModel,
  VerificationTokenModel,
} from '@cybershield/database';
import { ROLE_KEYS, resolvePermissionsForRoles } from '@cybershield/permissions';
import {
  generateCsrfToken,
  generateOpaqueToken,
  hashPassword,
  sha256Hash,
  verifyPassword,
} from '@cybershield/security';
import { FOUNDATION_EVENTS } from '@cybershield/types';
import type {
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
} from '@cybershield/validation';
import { AppError } from '../../lib/errors';
import { signAccessToken } from '../../lib/jwt';
import type { MailService } from '../../lib/mailer';
import { recordAuditEvent } from '../audit/audit.service';

export interface RequestMeta {
  requestId: string;
  ipAddress: string;
  userAgent: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'org'}-${suffix}`;
}

export function createAuthService(env: ApiEnv, mailer: MailService) {
  async function issueSession(
    user: { _id: { toString(): string }; email: string; isPlatformAdmin: boolean },
    activeOrganizationId: string | null,
    meta: RequestMeta,
  ) {
    const rawRefreshToken = generateOpaqueToken(48);
    const refreshTokenHash = sha256Hash(rawRefreshToken);
    const tokenFamily = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 86400 * 1000);

    const session = await SessionModel.create({
      userId: user._id.toString(),
      activeOrganizationId,
      refreshTokenHash,
      tokenFamily,
      previousTokenHashes: [],
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      expiresAt,
      lastUsedAt: new Date(),
    });

    const accessToken = signAccessToken(env, {
      sub: user._id.toString(),
      email: user.email,
      sid: session._id.toString(),
      adm: user.isPlatformAdmin,
    });

    const csrfToken = generateCsrfToken('cs-session', env.CSRF_SECRET);

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      csrfToken,
      sessionId: session._id.toString(),
      expiresAt,
    };
  }

  return {
    async register(input: RegisterRequest, meta: RequestMeta) {
      if (!env.FEATURE_REGISTRATION_ENABLED) {
        throw AppError.forbidden('Public registration is currently disabled');
      }

      const existing = await UserModel.findOne({ email: input.email }).lean();
      if (existing) {
        // Generic conflict message avoids excessive enumeration details while still informing registration flow
        throw AppError.conflict('An account with this email already exists');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await UserModel.create({
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        status: 'PENDING_VERIFICATION',
        isPlatformAdmin: false,
      });

      let organizationDto: { id: string; name: string; slug: string } | null = null;
      if (input.organizationName) {
        const org = await OrganizationModel.create({
          name: input.organizationName,
          slug: slugify(input.organizationName),
          status: 'ACTIVE',
          dataRegion: 'us-east',
          retentionDays: 90,
          storageMode: 'SHARED',
          createdBy: user._id,
        });
        await MembershipModel.create({
          organizationId: org._id,
          userId: user._id,
          roleKeys: [ROLE_KEYS.ORGANIZATION_OWNER],
          status: 'ACTIVE',
          joinedAt: new Date(),
        });
        organizationDto = { id: org._id.toString(), name: org.name, slug: org.slug };
      }

      // Single-use expiring verification token (stored hashed)
      const rawVerifyToken = generateOpaqueToken(32);
      await VerificationTokenModel.create({
        userId: user._id,
        tokenHash: sha256Hash(rawVerifyToken),
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      });

      await OutboxEventModel.create({
        eventId: crypto.randomUUID(),
        eventType: FOUNDATION_EVENTS.USER_REGISTERED,
        eventVersion: '1.0',
        organizationId: organizationDto ? organizationDto.id : null,
        correlationId: meta.requestId,
        actorId: user._id.toString(),
        payload: { email: user.email },
        status: 'PENDING',
        occurredAt: new Date(),
      });

      await recordAuditEvent({
        organizationId: organizationDto ? organizationDto.id : null,
        actorId: user._id.toString(),
        actorType: 'USER',
        action: 'auth.registered',
        resourceType: 'User',
        resourceId: user._id.toString(),
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      await mailer.sendVerificationEmail(user.email, rawVerifyToken);

      return {
        user: {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          status: user.status,
          isPlatformAdmin: user.isPlatformAdmin,
        },
        organization: organizationDto,
        verificationToken: env.NODE_ENV === 'test' ? rawVerifyToken : undefined,
      };
    },

    async verifyEmail(input: VerifyEmailRequest, meta: RequestMeta) {
      const tokenHash = sha256Hash(input.token);
      const record = await VerificationTokenModel.findOne({
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: new Date() },
      });

      if (!record) {
        throw AppError.validation('Verification token is invalid or expired');
      }

      record.usedAt = new Date();
      await record.save();

      await UserModel.updateOne(
        { _id: record.userId },
        { $set: { status: 'ACTIVE', emailVerifiedAt: new Date() } },
      );

      await recordAuditEvent({
        organizationId: null,
        actorId: record.userId.toString(),
        actorType: 'USER',
        action: 'auth.email_verified',
        resourceType: 'User',
        resourceId: record.userId.toString(),
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return { verified: true };
    },

    async login(input: LoginRequest, meta: RequestMeta) {
      const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');

      // Always return generic message for account enumeration protection
      const invalidMsg = 'Invalid email or password';
      if (!user) {
        await recordAuditEvent({
          organizationId: null,
          actorId: null,
          actorType: 'USER',
          action: 'auth.login_failed',
          resourceType: 'Session',
          requestId: meta.requestId,
          outcome: 'FAILURE',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { reason: 'user_not_found' },
        });
        throw AppError.unauthorized(invalidMsg);
      }

      const validPassword = await verifyPassword(user.passwordHash, input.password);
      if (!validPassword) {
        await recordAuditEvent({
          organizationId: null,
          actorId: user._id.toString(),
          actorType: 'USER',
          action: 'auth.login_failed',
          resourceType: 'Session',
          requestId: meta.requestId,
          outcome: 'FAILURE',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { reason: 'invalid_credentials' },
        });
        throw AppError.unauthorized(invalidMsg);
      }

      if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
        throw AppError.forbidden('Account is suspended or disabled');
      }

      const memberships = await MembershipModel.find({
        userId: user._id,
        status: 'ACTIVE',
      }).lean();

      const defaultOrgId = memberships[0]?.organizationId.toString() ?? null;
      const tokens = await issueSession(user, defaultOrgId, meta);

      user.lastLoginAt = new Date();
      await user.save();

      await recordAuditEvent({
        organizationId: defaultOrgId,
        actorId: user._id.toString(),
        actorType: 'USER',
        action: 'auth.login_succeeded',
        resourceType: 'Session',
        resourceId: tokens.sessionId,
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return {
        ...tokens,
        user: {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          status: user.status,
          isPlatformAdmin: user.isPlatformAdmin,
          activeOrganizationId: defaultOrgId,
        },
      };
    },

    async refresh(rawRefreshToken: string, meta: RequestMeta) {
      if (!rawRefreshToken) {
        throw AppError.unauthorized('Refresh token missing');
      }
      const incomingHash = sha256Hash(rawRefreshToken);

      // Detect reuse of a previously rotated token -> revoke entire token family!
      const reusedSession = await SessionModel.findOne({
        previousTokenHashes: incomingHash,
      }).select('+refreshTokenHash +previousTokenHashes');

      if (reusedSession) {
        await SessionModel.updateMany(
          { tokenFamily: reusedSession.tokenFamily },
          { $set: { revokedAt: new Date(), revokedReason: 'refresh_token_reuse_detected' } },
        );
        await recordAuditEvent({
          organizationId: reusedSession.activeOrganizationId?.toString() ?? null,
          actorId: reusedSession.userId.toString(),
          actorType: 'USER',
          action: 'auth.refresh_token_reuse_detected',
          resourceType: 'Session',
          resourceId: reusedSession._id.toString(),
          requestId: meta.requestId,
          outcome: 'DENIED',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        throw AppError.unauthorized(
          'Refresh token reuse detected. All sessions in this family have been revoked.',
          'TOKEN_REUSE_DETECTED',
        );
      }

      const session = await SessionModel.findOne({
        refreshTokenHash: incomingHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).select('+refreshTokenHash +previousTokenHashes');

      if (!session) {
        throw AppError.unauthorized('Invalid or expired refresh token', 'INVALID_TOKEN');
      }

      const user = await UserModel.findById(session.userId).lean();
      if (!user || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
        throw AppError.forbidden('Account is not active');
      }

      // Rotate refresh token
      const nextRefreshToken = generateOpaqueToken(48);
      const nextHash = sha256Hash(nextRefreshToken);
      session.previousTokenHashes.push(session.refreshTokenHash);
      session.refreshTokenHash = nextHash;
      session.lastUsedAt = new Date();
      session.expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 86400 * 1000);
      await session.save();

      const accessToken = signAccessToken(env, {
        sub: user._id.toString(),
        email: user.email,
        sid: session._id.toString(),
        adm: user.isPlatformAdmin,
      });
      const csrfToken = generateCsrfToken('cs-session', env.CSRF_SECRET);

      return {
        accessToken,
        refreshToken: nextRefreshToken,
        csrfToken,
        sessionId: session._id.toString(),
      };
    },

    async logout(
      sessionId: string,
      userId: string,
      organizationId: string | null,
      meta: RequestMeta,
    ) {
      await SessionModel.updateOne(
        { _id: sessionId, userId },
        { $set: { revokedAt: new Date(), revokedReason: 'user_logout' } },
      );
      await recordAuditEvent({
        organizationId,
        actorId: userId,
        actorType: 'USER',
        action: 'auth.logout',
        resourceType: 'Session',
        resourceId: sessionId,
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return { loggedOut: true };
    },

    async forgotPassword(input: ForgotPasswordRequest, meta: RequestMeta) {
      // Account enumeration protection: always return identical success response
      const user = await UserModel.findOne({ email: input.email }).lean();
      let testToken: string | undefined;
      if (user && user.status !== 'DISABLED') {
        const rawToken = generateOpaqueToken(32);
        await PasswordResetTokenModel.create({
          userId: user._id,
          tokenHash: sha256Hash(rawToken),
          expiresAt: new Date(Date.now() + 3600 * 1000),
        });
        await mailer.sendPasswordResetEmail(user.email, rawToken);
        await recordAuditEvent({
          organizationId: null,
          actorId: user._id.toString(),
          actorType: 'USER',
          action: 'auth.password_reset_requested',
          resourceType: 'User',
          resourceId: user._id.toString(),
          requestId: meta.requestId,
          outcome: 'SUCCESS',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        if (env.NODE_ENV === 'test') {
          testToken = rawToken;
        }
      }
      return {
        message: 'If an account exists for that email, password reset instructions have been sent.',
        resetToken: testToken,
      };
    },

    async resetPassword(input: ResetPasswordRequest, meta: RequestMeta) {
      const record = await PasswordResetTokenModel.findOne({
        tokenHash: sha256Hash(input.token),
        usedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (!record) {
        throw AppError.validation('Password reset token is invalid or expired');
      }

      const passwordHash = await hashPassword(input.newPassword);
      record.usedAt = new Date();
      await record.save();

      await UserModel.updateOne({ _id: record.userId }, { $set: { passwordHash } });
      await SessionModel.updateMany(
        { userId: record.userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'password_reset' } },
      );

      await recordAuditEvent({
        organizationId: null,
        actorId: record.userId.toString(),
        actorType: 'USER',
        action: 'auth.password_reset_completed',
        resourceType: 'User',
        resourceId: record.userId.toString(),
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return { reset: true };
    },

    async getCurrentUser(userId: string, activeOrganizationId?: string) {
      const user = await UserModel.findById(userId).lean();
      if (!user) {
        throw AppError.notFound('User not found');
      }

      const memberships = await MembershipModel.find({
        userId: user._id,
        status: 'ACTIVE',
      })
        .populate<{
          organizationId: {
            _id: { toString(): string };
            name: string;
            slug: string;
            status: string;
          };
        }>('organizationId', 'name slug status')
        .lean();

      const orgs = memberships
        .filter((m) => m.organizationId && typeof m.organizationId === 'object')
        .map((m) => ({
          id: m.organizationId._id.toString(),
          name: m.organizationId.name,
          slug: m.organizationId.slug,
          status: m.organizationId.status,
          roleKeys: m.roleKeys,
          permissions: resolvePermissionsForRoles(m.roleKeys),
        }));

      const activeOrg = activeOrganizationId
        ? (orgs.find((o) => o.id === activeOrganizationId) ?? null)
        : (orgs[0] ?? null);

      return {
        user: {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          status: user.status,
          emailVerifiedAt: user.emailVerifiedAt,
          isPlatformAdmin: user.isPlatformAdmin,
          lastLoginAt: user.lastLoginAt,
        },
        activeOrganization: activeOrg,
        organizations: orgs,
      };
    },

    async listSessions(userId: string, currentSessionId: string) {
      const sessions = await SessionModel.find({
        userId,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      })
        .sort({ lastUsedAt: -1 })
        .lean();

      return sessions.map((s) => ({
        id: s._id.toString(),
        current: s._id.toString() === currentSessionId,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        lastUsedAt: s.lastUsedAt,
        expiresAt: s.expiresAt,
      }));
    },

    async revokeSession(userId: string, targetSessionId: string, meta: RequestMeta) {
      const result = await SessionModel.updateOne(
        { _id: targetSessionId, userId },
        { $set: { revokedAt: new Date(), revokedReason: 'manual_revocation' } },
      );
      if (result.matchedCount === 0) {
        throw AppError.notFound('Session not found');
      }
      await recordAuditEvent({
        organizationId: null,
        actorId: userId,
        actorType: 'USER',
        action: 'auth.session_revoked',
        resourceType: 'Session',
        resourceId: targetSessionId,
        requestId: meta.requestId,
        outcome: 'SUCCESS',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return { revoked: true };
    },

    async selectOrganization(sessionId: string, userId: string, organizationId: string) {
      const membership = await MembershipModel.findOne({
        organizationId,
        userId,
        status: 'ACTIVE',
      }).lean();

      if (!membership) {
        throw AppError.forbidden(
          'Cannot switch to an organization you do not belong to',
          'TENANT_ACCESS_DENIED',
        );
      }

      await SessionModel.updateOne(
        { _id: sessionId, userId },
        { $set: { activeOrganizationId: organizationId } },
      );

      return {
        activeOrganizationId: organizationId,
        roleKeys: membership.roleKeys,
        permissions: resolvePermissionsForRoles(membership.roleKeys),
      };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
