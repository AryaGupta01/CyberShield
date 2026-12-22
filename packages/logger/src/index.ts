import pino, { type Logger, type LoggerOptions } from 'pino';

export const REDACT_PATHS: string[] = [
  'password',
  '*.password',
  'passwordHash',
  '*.passwordHash',
  'currentPassword',
  'newPassword',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'tokenHash',
  '*.tokenHash',
  'apiKey',
  '*.apiKey',
  'secret',
  '*.secret',
  'privateKey',
  '*.privateKey',
  'authorization',
  '*.authorization',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  'cookie',
  '*.cookie',
  'cookies',
  '*.cookies',
  'req.body.password',
  'req.body.currentPassword',
  'req.body.newPassword',
  'req.body.refreshToken',
  'req.body.token',
  'req.body.apiKey',
];

export interface CreateLoggerOptions {
  name: string;
  level?: string;
  environment?: string;
}

export function createLogger(options: CreateLoggerOptions): Logger {
  const isProd = options.environment === 'production';
  const loggerOptions: LoggerOptions = {
    name: options.name,
    level: options.level ?? (isProd ? 'info' : 'debug'),
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    base: {
      service: options.name,
      env: options.environment ?? process.env.NODE_ENV ?? 'development',
    },
    formatters: {
      level: (label) => ({ level: label }),
    },
  };

  return pino(loggerOptions);
}

export type { Logger };

