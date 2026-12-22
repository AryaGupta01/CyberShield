import type { Request, Response } from 'express';
import type { ApiEnv } from '@cybershield/config';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../middleware/csrf';
import type { AuthService, RequestMeta } from './auth.service';

function extractMeta(req: Request): RequestMeta {
  return {
    requestId: req.requestId,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? '',
    userAgent: req.header('user-agent') ?? '',
  };
}

function resolveCookieDomain(rawDomain: string): string | undefined {
  const trimmed = rawDomain.trim();
  if (!trimmed || trimmed === 'localhost') {
    return undefined;
  }
  return trimmed;
}

function setAuthCookies(res: Response, env: ApiEnv, refreshToken: string, csrfToken: string): void {
  const maxAgeMs = env.JWT_REFRESH_TTL_DAYS * 86400 * 1000;
  const domain = resolveCookieDomain(env.COOKIE_DOMAIN);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain,
    path: '/api/v1/auth',
    maxAge: maxAgeMs,
  });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false, // readable by frontend JS for double-submit header
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain,
    path: '/',
    maxAge: maxAgeMs,
  });
}

function clearAuthCookies(res: Response, env: ApiEnv): void {
  const domain = resolveCookieDomain(env.COOKIE_DOMAIN);
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain,
    path: '/api/v1/auth',
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain,
    path: '/',
  });
}

export function createAuthController(env: ApiEnv, authService: AuthService) {
  return {
    register: async (req: Request, res: Response) => {
      const result = await authService.register(req.body, extractMeta(req));
      sendSuccess(res, result, 201);
    },

    verifyEmail: async (req: Request, res: Response) => {
      const result = await authService.verifyEmail(req.body, extractMeta(req));
      sendSuccess(res, result);
    },

    login: async (req: Request, res: Response) => {
      const result = await authService.login(req.body, extractMeta(req));
      setAuthCookies(res, env, result.refreshToken, result.csrfToken);
      sendSuccess(res, {
        accessToken: result.accessToken,
        csrfToken: result.csrfToken,
        user: result.user,
      });
    },

    refresh: async (req: Request, res: Response) => {
      const rawToken =
        (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
        (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);
      if (!rawToken) {
        throw AppError.unauthorized('Refresh token missing');
      }
      const result = await authService.refresh(rawToken, extractMeta(req));
      setAuthCookies(res, env, result.refreshToken, result.csrfToken);
      sendSuccess(res, {
        accessToken: result.accessToken,
        csrfToken: result.csrfToken,
      });
    },

    logout: async (req: Request, res: Response) => {
      const result = await authService.logout(
        req.principal!.sessionId,
        req.principal!.userId,
        req.principal!.organizationId ?? null,
        extractMeta(req),
      );
      clearAuthCookies(res, env);
      sendSuccess(res, result);
    },

    forgotPassword: async (req: Request, res: Response) => {
      const result = await authService.forgotPassword(req.body, extractMeta(req));
      sendSuccess(res, result);
    },

    resetPassword: async (req: Request, res: Response) => {
      const result = await authService.resetPassword(req.body, extractMeta(req));
      sendSuccess(res, result);
    },

    me: async (req: Request, res: Response) => {
      const result = await authService.getCurrentUser(
        req.principal!.userId,
        req.principal!.organizationId,
      );
      sendSuccess(res, result);
    },

    listSessions: async (req: Request, res: Response) => {
      const sessions = await authService.listSessions(
        req.principal!.userId,
        req.principal!.sessionId,
      );
      sendSuccess(res, sessions);
    },

    revokeSession: async (req: Request, res: Response) => {
      const result = await authService.revokeSession(
        req.principal!.userId,
        String(req.params.sessionId),
        extractMeta(req),
      );
      sendSuccess(res, result);
    },

    selectOrganization: async (req: Request, res: Response) => {
      const result = await authService.selectOrganization(
        req.principal!.sessionId,
        req.principal!.userId,
        req.body.organizationId,
      );
      sendSuccess(res, result);
    },
  };
}

