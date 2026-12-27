import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

const booleanFromString = z.union([z.boolean(), z.string()]).transform((value) => {
  if (typeof value === 'boolean') return value;
  return value.toLowerCase() === 'true' || value === '1';
});

export const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  DEPLOYMENT_PROFILE: z
    .enum(['development', 'test', 'free-cloud', 'production'])
    .default('development'),
  APP_NAME: z.string().min(1).default('CyberShield'),
  APP_VERSION: z.string().min(1).default('0.1.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export const apiEnvSchema = baseEnvSchema
  .extend({
    API_HOST: z.string().default('0.0.0.0'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    API_URL: z.string().url().default('http://localhost:4000'),
    CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),

    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    MONGODB_DB_NAME: z.string().min(1).default('cybershield_dev'),
    MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(20),
    MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(50).default(2),

    REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
    REDIS_KEY_PREFIX: z.string().default('cybershield:'),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(2),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    JWT_ISSUER: z.string().default('cybershield-api'),
    JWT_AUDIENCE: z.string().default('cybershield-web'),

    COOKIE_DOMAIN: z.string().default('localhost'),
    COOKIE_SECURE: booleanFromString.default(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    CSRF_SECRET: z.string().min(32, 'CSRF_SECRET must be at least 32 characters'),

    // Optional infrastructure feature flags (disabled optional services require no credentials)
    FEATURE_REGISTRATION_ENABLED: booleanFromString.default(true),
    FEATURE_REALTIME_EVENTS: booleanFromString.default(true),
    FEATURE_OPENSEARCH_ENABLED: booleanFromString.default(false),
    FEATURE_OBJECT_STORAGE_ENABLED: booleanFromString.default(false),
    FEATURE_EMAIL_ENABLED: booleanFromString.default(false),
    FEATURE_BACKGROUND_WORKERS_ENABLED: booleanFromString.default(false),
    FEATURE_AI_ENABLED: booleanFromString.default(false),

    SMTP_HOST: z.string().optional().default(''),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
    SMTP_SECURE: booleanFromString.default(true),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASSWORD: z.string().optional().default(''),
    EMAIL_FROM: z.string().optional().default('noreply@cybershield.local'),

    S3_ENDPOINT: z.string().optional().default(''),
    S3_REGION: z.string().optional().default('auto'),
    S3_BUCKET: z.string().optional().default(''),
    S3_ACCESS_KEY: z.string().optional().default(''),
    S3_SECRET_KEY: z.string().optional().default(''),
    S3_FORCE_PATH_STYLE: booleanFromString.default(true),

    OPENSEARCH_NODE: z.string().optional().default(''),
    OPENSEARCH_INDEX_PREFIX: z.string().optional().default('cybershield-events'),

    METRICS_ENABLED: booleanFromString.default(true),
    METRICS_TOKEN: z.string().min(16, 'METRICS_TOKEN must be at least 16 characters').optional(),
    OTEL_ENABLED: booleanFromString.default(false),
    OTEL_SERVICE_NAME: z.string().default('cybershield-api'),
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional().default(''),
  })
  .superRefine((env, ctx) => {
    if (env.FEATURE_EMAIL_ENABLED) {
      if (!env.SMTP_HOST) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SMTP_HOST'],
          message: 'SMTP_HOST is required when FEATURE_EMAIL_ENABLED=true',
        });
      }
      if (!env.EMAIL_FROM || !z.string().email().safeParse(env.EMAIL_FROM).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EMAIL_FROM'],
          message: 'Valid EMAIL_FROM is required when FEATURE_EMAIL_ENABLED=true',
        });
      }
      if (env.NODE_ENV === 'production' || env.NODE_ENV === 'staging') {
        if (!env.SMTP_USER || !env.SMTP_PASSWORD) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['SMTP_PASSWORD'],
            message:
              'SMTP_USER and SMTP_PASSWORD are required in production when FEATURE_EMAIL_ENABLED=true',
          });
        }
      }
    }

    if (env.FEATURE_OPENSEARCH_ENABLED && !env.OPENSEARCH_NODE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OPENSEARCH_NODE'],
        message: 'OPENSEARCH_NODE is required when FEATURE_OPENSEARCH_ENABLED=true',
      });
    }

    if (env.FEATURE_OBJECT_STORAGE_ENABLED) {
      for (const field of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'] as const) {
        if (!env[field]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${field} is required when FEATURE_OBJECT_STORAGE_ENABLED=true`,
          });
        }
      }
    }
  });

export const workerEnvSchema = baseEnvSchema.extend({
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('cybershield_dev'),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(50).default(1),
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
  REDIS_KEY_PREFIX: z.string().default('cybershield:'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(100).default(5),
  OTEL_ENABLED: booleanFromString.default(false),
  OTEL_SERVICE_NAME: z.string().default('cybershield-workers'),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

let envLoaded = false;

export function loadDotEnv(explicitPath?: string): void {
  if (envLoaded && !explicitPath) return;
  const candidate = explicitPath ?? path.resolve(process.cwd(), '../../.env');
  dotenv.config({ path: candidate });
  dotenv.config();
  envLoaded = true;
}

function assertNoWeakProductionSecrets(env: ApiEnv): void {
  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'staging') {
    return;
  }
  const secretFields: Array<[string, string | undefined]> = [
    ['JWT_ACCESS_SECRET', env.JWT_ACCESS_SECRET],
    ['JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET],
    ['CSRF_SECRET', env.CSRF_SECRET],
    ['METRICS_TOKEN', env.METRICS_TOKEN],
  ];
  for (const [name, value] of secretFields) {
    if (value && value.toLowerCase().includes('change-me')) {
      throw new Error(`Insecure placeholder secret detected for ${name} in ${env.NODE_ENV}`);
    }
  }
  if (!env.COOKIE_SECURE) {
    throw new Error(`COOKIE_SECURE must be true in ${env.NODE_ENV}`);
  }
}

export function loadApiEnv(rawEnv: NodeJS.ProcessEnv = process.env): ApiEnv {
  const parsed = apiEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('\n  - ');
    throw new Error(`Invalid API environment configuration:\n  - ${formatted}`);
  }
  assertNoWeakProductionSecrets(parsed.data);
  return parsed.data;
}

export function loadWorkerEnv(rawEnv: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const parsed = workerEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('\n  - ');
    throw new Error(`Invalid Worker environment configuration:\n  - ${formatted}`);
  }
  return parsed.data;
}

export function parseCorsOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
