import { Worker } from 'bullmq';
import { loadDotEnv, loadWorkerEnv } from '@cybershield/config';
import { connectDatabase, disconnectDatabase } from '@cybershield/database';
import { createLogger } from '@cybershield/logger';
import { createMetricsRegistry } from '@cybershield/observability';
import {
  QUEUE_NAMES,
  createBullConnectionOptions,
  type FoundationVerificationJobPayload,
} from '@cybershield/queue';

// Simple in-process idempotency tracker for Phase 0 verification (production uses durable store/Redis)
const processedKeys = new Set<string>();

async function bootstrap(): Promise<void> {
  loadDotEnv();
  const env = loadWorkerEnv();
  const logger = createLogger({
    name: 'cybershield-workers',
    level: env.LOG_LEVEL,
    environment: env.NODE_ENV,
  });
  const metrics = createMetricsRegistry('cybershield-workers');

  await connectDatabase({
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB_NAME,
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: env.MONGODB_MIN_POOL_SIZE,
  });
  logger.info({ dbName: env.MONGODB_DB_NAME }, 'Worker connected to MongoDB');

  const connection = createBullConnectionOptions(env.REDIS_URL);

  const verificationWorker = new Worker<FoundationVerificationJobPayload>(
    QUEUE_NAMES.FOUNDATION_VERIFICATION,
    async (job) => {
      const start = process.hrtime.bigint();
      const { context, message, requestedAt } = job.data;

      if (processedKeys.has(context.idempotencyKey)) {
        logger.info(
          {
            jobId: job.id,
            correlationId: context.correlationId,
            idempotencyKey: context.idempotencyKey,
          },
          'Duplicate job skipped (idempotent consumer)',
        );
        return { skipped: true };
      }

      logger.info(
        {
          jobId: job.id,
          queue: job.queueName,
          organizationId: context.organizationId,
          correlationId: context.correlationId,
          actorId: context.actorId,
          message,
          requestedAt,
        },
        'Processing foundation verification job',
      );

      processedKeys.add(context.idempotencyKey);
      if (processedKeys.size > 5000) {
        processedKeys.clear();
      }

      const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      metrics.workerJobDuration.observe({ queue: job.queueName }, durationSeconds);
      metrics.workerJobsTotal.inc({ queue: job.queueName, status: 'completed' });

      return {
        processed: true,
        processedAt: new Date().toISOString(),
        correlationId: context.correlationId,
      };
    },
    {
      connection,
      prefix: 'cybershield:bull',
      concurrency: env.WORKER_CONCURRENCY,
    },
  );

  verificationWorker.on('completed', (job) => {
    logger.info({ jobId: job.id, queue: job.queueName }, 'Worker job completed');
  });

  verificationWorker.on('failed', (job, err) => {
    metrics.workerJobsTotal.inc({ queue: job?.queueName ?? 'unknown', status: 'failed' });
    logger.error({ jobId: job?.id, queue: job?.queueName, err }, 'Worker job failed');
  });

  verificationWorker.on('error', (err) => {
    logger.warn({ err: err.message }, 'Worker connection error');
  });

  logger.info(
    { queue: QUEUE_NAMES.FOUNDATION_VERIFICATION, concurrency: env.WORKER_CONCURRENCY },
    'CyberShield background worker started',
  );

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Worker graceful shutdown initiated');
    await verificationWorker.close();
    await disconnectDatabase();
    logger.info('Worker shutdown completed');
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Fatal worker bootstrap error:', err);
  process.exit(1);
});
