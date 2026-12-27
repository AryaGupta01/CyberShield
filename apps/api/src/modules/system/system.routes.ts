import crypto from 'crypto';
import { Router, type RequestHandler } from 'express';
import type Redis from 'ioredis';
import type { ApiEnv } from '@cybershield/config';
import { isDatabaseHealthy } from '@cybershield/database';
import type { MetricsRegistry } from '@cybershield/observability';
import type {
  FoundationVerificationJobPayload,
  Queue,
} from '@cybershield/queue';
import { timingSafeEqualHex } from '@cybershield/security';
import { asyncHandler } from '../../lib/async-handler';
import { AppError } from '../../lib/errors';
import { sendSuccess } from '../../lib/response';

export interface SystemRouterDeps {
  env: ApiEnv;
  redis: Redis | null;
  verificationQueue: Queue<FoundationVerificationJobPayload> | null;
  metrics: MetricsRegistry;
  requireAuth: RequestHandler;
}

export function createHealthRouter(deps: Pick<SystemRouterDeps, 'env' | 'redis'>): Router {
  const router = Router();

  router.get('/live', (_req, res) => {
    sendSuccess(res, {
      status: 'ok',
      version: deps.env.APP_VERSION,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  router.get(
    '/ready',
    asyncHandler(async (_req, res) => {
      const dbOk = isDatabaseHealthy();
      let redisOk = false;
      if (deps.redis) {
        try {
          const pong = await deps.redis.ping();
          redisOk = pong === 'PONG';
        } catch {
          redisOk = false;
        }
      }
      const overallOk = dbOk && redisOk;
      res.status(overallOk ? 200 : 503).json({
        success: overallOk,
        data: {
          status: overallOk ? 'ok' : 'degraded',
          version: deps.env.APP_VERSION,
          profile: deps.env.DEPLOYMENT_PROFILE,
          uptimeSeconds: Math.round(process.uptime()),
          checks: {
            database: dbOk ? 'ok' : 'down',
            redis: redisOk ? 'ok' : 'down',
            opensearch: deps.env.FEATURE_OPENSEARCH_ENABLED ? 'enabled' : 'disabled',
            objectStorage: deps.env.FEATURE_OBJECT_STORAGE_ENABLED ? 'enabled' : 'disabled',
            email: deps.env.FEATURE_EMAIL_ENABLED ? 'enabled' : 'disabled',
            backgroundWorkers: deps.env.FEATURE_BACKGROUND_WORKERS_ENABLED ? 'enabled' : 'disabled',
            ai: deps.env.FEATURE_AI_ENABLED ? 'enabled' : 'disabled',
          },
        },
        meta: {
          requestId: (res.locals.requestId as string) ?? 'unknown',
        },
      });
    }),
  );

  return router;
}

export function createSystemRouter(deps: SystemRouterDeps): Router {
  const router = Router();

  router.get('/version', (_req, res) => {
    sendSuccess(res, {
      name: deps.env.APP_NAME,
      version: deps.env.APP_VERSION,
      environment: deps.env.NODE_ENV,
      deploymentProfile: deps.env.DEPLOYMENT_PROFILE,
      apiVersion: 'v1',
      features: {
        registration: deps.env.FEATURE_REGISTRATION_ENABLED,
        realtimeEvents: deps.env.FEATURE_REALTIME_EVENTS,
        opensearch: deps.env.FEATURE_OPENSEARCH_ENABLED,
        objectStorage: deps.env.FEATURE_OBJECT_STORAGE_ENABLED,
        email: deps.env.FEATURE_EMAIL_ENABLED,
        backgroundWorkers: deps.env.FEATURE_BACKGROUND_WORKERS_ENABLED,
        ai: deps.env.FEATURE_AI_ENABLED,
      },
    });
  });

  router.post(
    '/queue-ping',
    deps.requireAuth,
    asyncHandler(async (req, res) => {
      if (!deps.verificationQueue) {
        throw AppError.serviceUnavailable('Queue infrastructure is not connected');
      }
      const idempotencyKey = crypto.randomUUID();
      const job = await deps.verificationQueue.add(
        'foundation-ping',
        {
          context: {
            organizationId: req.principal?.organizationId ?? null,
            correlationId: req.requestId,
            actorId: req.principal?.userId,
            idempotencyKey,
          },
          message: 'Phase 0 foundation verification job',
          requestedAt: new Date().toISOString(),
        },
        { jobId: `ping-${idempotencyKey}` },
      );
      sendSuccess(
        res,
        {
          queued: true,
          jobId: job.id,
          queue: deps.verificationQueue.name,
        },
        202,
      );
    }),
  );

  return router;
}

export function createMetricsRouter(deps: Pick<SystemRouterDeps, 'env' | 'metrics'>): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      if (!deps.env.METRICS_ENABLED) {
        throw AppError.notFound('Metrics endpoint is disabled');
      }
      if (deps.env.METRICS_TOKEN) {
        const header = req.header('authorization') ?? '';
        const provided = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
        const expectedHex = Buffer.from(deps.env.METRICS_TOKEN, 'utf8').toString('hex');
        const providedHex = Buffer.from(provided, 'utf8').toString('hex');
        if (!timingSafeEqualHex(expectedHex, providedHex)) {
          throw AppError.unauthorized('Valid metrics token required');
        }
      }
      const text = await deps.metrics.getMetricsText();
      res.setHeader('Content-Type', deps.metrics.registry.contentType);
      res.status(200).send(text);
    }),
  );

  return router;
}

