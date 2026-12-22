import type { NextFunction, Request, Response } from 'express';
import type { Logger } from '@cybershield/logger';
import type { MetricsRegistry } from '@cybershield/observability';

export function createRequestLoggerMiddleware(logger: Logger, metrics: MetricsRegistry) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      const routePath =
        req.route && typeof req.route.path === 'string'
          ? `${req.baseUrl}${req.route.path}`
          : req.path;
      const statusCode = String(res.statusCode);

      metrics.httpRequestDuration.observe(
        { method: req.method, route: routePath, status_code: statusCode },
        durationSeconds,
      );
      metrics.httpRequestTotal.inc({
        method: req.method,
        route: routePath,
        status_code: statusCode,
      });

      const logLevel = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
      logger[logLevel](
        {
          requestId: req.requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Math.round(durationSeconds * 1000 * 100) / 100,
          userId: req.principal?.userId,
          organizationId: req.tenant?.organizationId,
        },
        'HTTP request completed',
      );
    });

    next();
  };
}

