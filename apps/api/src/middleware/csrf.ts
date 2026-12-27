import type { NextFunction, Request, Response } from 'express';
import type { ApiEnv } from '@cybershield/config';
import { verifyCsrfToken } from '@cybershield/security';
import { AppError } from '../lib/errors';

export const CSRF_COOKIE_NAME = 'cs_csrf';
export const REFRESH_COOKIE_NAME = 'cs_refresh';

/**
 * Validates double-submit CSRF token on cookie-authenticated state-changing endpoints
 * (e.g., refresh, logout) when the CSRF cookie is present.
 */
export function createCsrfMiddleware(env: ApiEnv) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
    const headerToken = req.header('x-csrf-token');

    if (!cookieToken) {
      next();
      return;
    }
    if (
      !headerToken ||
      cookieToken !== headerToken ||
      !verifyCsrfToken(headerToken, 'cs-session', env.CSRF_SECRET)
    ) {
      next(new AppError({ statusCode: 403, code: 'CSRF_INVALID', message: 'Invalid CSRF token' }));
      return;
    }
    next();
  };
}
