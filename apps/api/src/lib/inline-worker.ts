import type { ApiEnv } from '@cybershield/config';
import type { Logger } from '@cybershield/logger';
import type { MetricsRegistry } from '@cybershield/observability';
import {
  QUEUE_NAMES,
  Worker,
  createBullConnectionOptions,
  type FoundationVerificationJobPayload,
} from '@cybershield/queue';

/**
 * Lightweight in-process BullMQ worker used ONLY when
 * FEATURE_BACKGROUND_WORKERS_ENABLED=true on the API runtime (e.g. free-cloud single-service tier).
 * Full production deployments should leave this false and run @cybershield/workers separately.
 */
export function startInlineWorker(
  env: ApiEnv,
  logger: Logger,
  metrics: MetricsRegistry,
): Worker<FoundationVerificationJobPayload> {
  const processedKeys = new Set<string>();
  const connection = createBullConnectionOptions(env.REDIS_URL);

  const worker = new Worker<FoundationVerificationJobPayload>(
    QUEUE_NAMES.FOUNDATION_VERIFICATION,
    async (job) => {
      const start = process.hrtime.bigint();
      const { context, message, requestedAt } = job.data;

      if (processedKeys.has(context.idempotencyKey)) {
        return { skipped: true };
      }

      logger.info(
        {
          jobId: job.id,
          queue: job.queueName,
          organizationId: context.organizationId,
          correlationId: context.correlationId,
          message,
          requestedAt,
          runtime: 'inline-api-worker',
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

  worker.on('failed', (job, err) => {
    metrics.workerJobsTotal.inc({ queue: job?.queueName ?? 'unknown', status: 'failed' });
    logger.error({ jobId: job?.id, queue: job?.queueName, err }, 'Inline worker job failed');
  });

  worker.on('error', (err) => {
    logger.warn({ err: err.message }, 'Inline worker Redis connection error');
  });

  logger.info(
    { queue: QUEUE_NAMES.FOUNDATION_VERIFICATION, concurrency: env.WORKER_CONCURRENCY },
    'Inline background worker started inside API process',
  );

  return worker;
}
