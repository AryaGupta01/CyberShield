import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import type Redis from 'ioredis';
import { parseCorsOrigins, type ApiEnv } from '@cybershield/config';
import type { Logger } from '@cybershield/logger';
import type { MetricsRegistry } from '@cybershield/observability';
import type { FoundationVerificationJobPayload, Queue } from '@cybershield/queue';
import { sanitizeNoSqlInput } from '@cybershield/security';
import { createMailService } from './lib/mailer';
import { createRequireAuth } from './middleware/auth';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler';
import { requestIdMiddleware } from './middleware/request-id';
import { createRequestLoggerMiddleware } from './middleware/request-logger';
import { createAlertsRouter } from './modules/alerts/alerts.routes';
import { createAnalyticsRouter } from './modules/analytics/analytics.routes';
import { createApiKeysRouter } from './modules/api-keys/api-keys.routes';
import { createApprovalsRouter } from './modules/approvals/approvals.routes';
import { createAssetsRouter } from './modules/assets/assets.routes';
import { createAuditRouter } from './modules/audit/audit.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createControlsRouter } from './modules/controls/controls.routes';
import { createCorrelationRouter } from './modules/correlation/correlation.routes';
import { createCoverageRouter } from './modules/coverage/coverage.routes';
import { createEventsRouter } from './modules/events/events.routes';
import { createEvidenceRouter } from './modules/evidence/evidence.routes';
import { createGovernanceRouter } from './modules/governance/governance.routes';
import { createIncidentRouter } from './modules/incidents/incident.routes';
import { createIntegrationsRouter } from './modules/integrations/integrations.routes';
import { createIntelligenceRouter } from './modules/intelligence/intelligence.routes';
import { createIocsRouter } from './modules/iocs/iocs.routes';
import { createOrganizationRouter } from './modules/organizations/organization.routes';
import { createOverviewRouter } from './modules/overview/overview.routes';
import { createPlaybooksRouter } from './modules/playbooks/playbooks.routes';
import { createReplayLabRouter } from './modules/replay-lab/replay-lab.routes';
import { createReportsRouter } from './modules/reports/reports.routes';
import { createRulesRouter } from './modules/rules/rules.routes';
import { createSourcesRouter } from './modules/sources/sources.routes';
import { createTimeMachineRouter } from './modules/time-machine/time-machine.routes';
import { createVulnerabilitiesRouter } from './modules/vulnerabilities/vulnerabilities.routes';
import {
  createHealthRouter,
  createMetricsRouter,
  createSystemRouter,
} from './modules/system/system.routes';
import { openApiSpec } from './openapi/spec';

export interface CreateAppOptions {
  env: ApiEnv;
  logger: Logger;
  metrics: MetricsRegistry;
  redis: Redis | null;
  verificationQueue: Queue<FoundationVerificationJobPayload> | null;
  emitToOrg?: (organizationId: string, event: string, payload: unknown) => void;
}

export function createApp(options: CreateAppOptions): Express {
  const { env, logger, metrics, redis, verificationQueue, emitToOrg } = options;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Core security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: parseCorsOrigins(env.CORS_ALLOWED_ORIGINS),
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-organization-id',
        'x-request-id',
        'x-csrf-token',
      ],
    }),
  );

  app.use(requestIdMiddleware);
  app.use(createRequestLoggerMiddleware(logger, metrics));

  // Global request limits & parsing
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(cookieParser());

  // Mitigate NoSQL operator injection on parsed inputs
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeNoSqlInput(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeNoSqlInput(req.query);
    }
    next();
  });

  // General API rate limiting
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: env.NODE_ENV === 'test' ? 2000 : 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Rate limit exceeded',
          details: [],
        },
        meta: { requestId: 'rate-limited' },
      },
    }),
  );

  // Infrastructure routes
  app.use('/health', createHealthRouter({ env, redis }));
  app.use('/metrics', createMetricsRouter({ env, metrics }));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  const requireAuth = createRequireAuth(env);
  const mailer = createMailService(env, logger);

  // Versioned API routes (/api/v1)
  const v1 = express.Router();
  v1.use('/system', createSystemRouter({ env, redis, verificationQueue, metrics, requireAuth }));
  v1.use('/auth', createAuthRouter(env, mailer, requireAuth));
  v1.use('/overview', createOverviewRouter(requireAuth));
  v1.use('/analytics', createAnalyticsRouter(requireAuth));
  v1.use('/organizations', createOrganizationRouter(requireAuth));
  v1.use('/api-keys', createApiKeysRouter(requireAuth));
  v1.use('/sources', createSourcesRouter(requireAuth));
  v1.use('/events', createEventsRouter(requireAuth, emitToOrg));
  v1.use('/alerts', createAlertsRouter(requireAuth));
  v1.use('/rules', createRulesRouter(requireAuth));
  v1.use('/replay-lab', createReplayLabRouter(requireAuth));
  v1.use('/correlation', createCorrelationRouter(requireAuth));
  v1.use('/coverage', createCoverageRouter(requireAuth));
  v1.use('/incidents', createIncidentRouter(requireAuth));
  v1.use('/time-machine', createTimeMachineRouter(requireAuth));
  v1.use('/evidence', createEvidenceRouter(requireAuth));
  v1.use('/iocs', createIocsRouter(requireAuth));
  v1.use('/intelligence', createIntelligenceRouter(requireAuth));
  v1.use('/assets', createAssetsRouter(requireAuth));
  v1.use('/vulnerabilities', createVulnerabilitiesRouter(requireAuth));
  v1.use('/playbooks', createPlaybooksRouter(requireAuth));
  v1.use('/approvals', createApprovalsRouter(requireAuth));
  v1.use('/integrations', createIntegrationsRouter(requireAuth));
  v1.use('/reports', createReportsRouter(requireAuth));
  v1.use('/controls', createControlsRouter(requireAuth));
  v1.use('/governance', createGovernanceRouter(requireAuth));
  v1.use('/audit', createAuditRouter(requireAuth));
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger, metrics));

  return app;
}
