import { JobsOptions, Queue, Worker, type ConnectionOptions } from 'bullmq';
import Redis from 'ioredis';

export { Worker };
export type { Queue, ConnectionOptions, JobsOptions };

/**
 * Canonical CyberShield queue names (Phase 0 + reserved future queues).
 */
export const QUEUE_NAMES = {
  FOUNDATION_VERIFICATION: 'foundation-verification',
  // Reserved for subsequent phases:
  LOG_INGESTION: 'log-ingestion',
  LOG_NORMALIZATION: 'log-normalization',
  EVENT_ENRICHMENT: 'event-enrichment',
  THREAT_DETECTION: 'threat-detection',
  EVENT_CORRELATION: 'event-correlation',
  ALERT_PROCESSING: 'alert-processing',
  NOTIFICATION_DELIVERY: 'notification-delivery',
  REPORT_GENERATION: 'report-generation',
  AUTOMATION_EXECUTION: 'automation-execution',
  THREAT_INTELLIGENCE_SYNC: 'threat-intelligence-sync',
  AUDIT_PROCESSING: 'audit-processing',
  DATA_RETENTION: 'data-retention',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface TenantJobContext {
  organizationId: string | null;
  correlationId: string;
  actorId?: string;
  idempotencyKey: string;
}

export interface FoundationVerificationJobPayload {
  context: TenantJobContext;
  message: string;
  requestedAt: string;
}

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000,
  },
  removeOnComplete: {
    age: 3600,
    count: 500,
  },
  removeOnFail: {
    age: 86400,
    count: 1000,
  },
};

export function createRedisClient(redisUrl: string, keyPrefix?: string): Redis {
  const useTls = redisUrl.startsWith('rediss://');
  return new Redis(redisUrl, {
    keyPrefix,
    maxRetriesPerRequest: null,
    // Disable ready check on TLS cloud Redis (e.g. Upstash) to avoid unnecessary INFO commands
    enableReadyCheck: !useTls,
    connectTimeout: 10000,
    lazyConnect: true,
    ...(useTls ? { tls: {} } : {}),
    retryStrategy(times) {
      if (times > 10) return null;
      return Math.min(times * 500, 5000);
    },
  });
}

export function createBullConnectionOptions(redisUrl: string): ConnectionOptions {
  const parsed = new URL(redisUrl);
  const useTls = parsed.protocol === 'rediss:';
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    db: parsed.pathname && parsed.pathname.length > 1 ? Number(parsed.pathname.slice(1)) : 0,
    enableReadyCheck: !useTls,
    connectTimeout: 10000,
    ...(useTls ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

export function createQueue<TPayload = unknown>(
  name: QueueName,
  connection: ConnectionOptions,
  prefix = 'cybershield:bull',
): Queue<TPayload> {
  return new Queue<TPayload>(name, {
    connection,
    prefix,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });
}

export function buildTenantCacheKey(
  organizationId: string,
  namespace: string,
  key: string,
): string {
  return `org:${organizationId}:${namespace}:${key}`;
}

