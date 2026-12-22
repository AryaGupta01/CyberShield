import { describe, expect, it } from 'vitest';
import { loadApiEnv, loadWorkerEnv, parseCorsOrigins } from './index';

describe('config validation', () => {
  const validApiEnv: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/cybershield_test',
    REDIS_URL: 'redis://127.0.0.1:6379',
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
    CSRF_SECRET: 'c'.repeat(40),
    METRICS_TOKEN: 'd'.repeat(24),
  };

  it('parses valid API env with defaults', () => {
    const env = loadApiEnv(validApiEnv);
    expect(env.API_PORT).toBe(4000);
    expect(env.JWT_ACCESS_TTL).toBe('15m');
    expect(env.FEATURE_REGISTRATION_ENABLED).toBe(true);
  });

  it('fails startup when required secrets are missing or too short', () => {
    expect(() =>
      loadApiEnv({
        ...validApiEnv,
        JWT_ACCESS_SECRET: 'short',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects placeholder secrets and insecure cookies in production', () => {
    expect(() =>
      loadApiEnv({
        ...validApiEnv,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'true',
        JWT_ACCESS_SECRET: 'change-me-dev-access-secret-minimum-32-chars',
      }),
    ).toThrow(/Insecure placeholder secret/);

    expect(() =>
      loadApiEnv({
        ...validApiEnv,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('parses valid worker env', () => {
    const env = loadWorkerEnv({
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/cybershield_test',
      REDIS_URL: 'redis://127.0.0.1:6379',
    });
    expect(env.WORKER_CONCURRENCY).toBe(5);
  });

  it('parses comma-separated CORS origins', () => {
    expect(parseCorsOrigins('http://localhost:3000, https://app.cybershield.io ')).toEqual([
      'http://localhost:3000',
      'https://app.cybershield.io',
    ]);
  });
});

