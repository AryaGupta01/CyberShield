import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import type { ApiEnv } from '@cybershield/config';
import {
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  selectOrganizationSchema,
  verifyEmailRequestSchema,
} from '@cybershield/validation';
import { asyncHandler } from '../../lib/async-handler';
import type { MailService } from '../../lib/mailer';
import { createCsrfMiddleware } from '../../middleware/csrf';
import { validateBody } from '../../middleware/validate';
import { createAuthController } from './auth.controller';
import { createAuthService } from './auth.service';

export function createAuthRouter(
  env: ApiEnv,
  mailer: MailService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  const service = createAuthService(env, mailer);
  const controller = createAuthController(env, service);
  const csrf = createCsrfMiddleware(env);

  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 1000 : 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
        details: [],
      },
      meta: { requestId: 'rate-limited' },
    },
  });

  router.post(
    '/register',
    authRateLimit,
    validateBody(registerRequestSchema),
    asyncHandler(controller.register),
  );
  router.post(
    '/verify-email',
    authRateLimit,
    validateBody(verifyEmailRequestSchema),
    asyncHandler(controller.verifyEmail),
  );
  router.post(
    '/login',
    authRateLimit,
    validateBody(loginRequestSchema),
    asyncHandler(controller.login),
  );
  router.post('/refresh', csrf, asyncHandler(controller.refresh));
  router.post('/logout', requireAuth, csrf, asyncHandler(controller.logout));
  router.post(
    '/forgot-password',
    authRateLimit,
    validateBody(forgotPasswordRequestSchema),
    asyncHandler(controller.forgotPassword),
  );
  router.post(
    '/reset-password',
    authRateLimit,
    validateBody(resetPasswordRequestSchema),
    asyncHandler(controller.resetPassword),
  );
  router.get('/me', requireAuth, asyncHandler(controller.me));
  router.get('/sessions', requireAuth, asyncHandler(controller.listSessions));
  router.delete('/sessions/:sessionId', requireAuth, asyncHandler(controller.revokeSession));
  router.post(
    '/select-organization',
    requireAuth,
    validateBody(selectOrganizationSchema),
    asyncHandler(controller.selectOrganization),
  );

  return router;
}

