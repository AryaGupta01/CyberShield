import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import type { Logger } from '@cybershield/logger';
import type { MetricsRegistry } from '@cybershield/observability';
import { AppError } from '../lib/errors';
import { sendError } from '../lib/response';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound('API endpoint not found'));
}

export function createErrorHandler(logger: Logger, metrics: MetricsRegistry): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;

    if (err instanceof AppError) {
      metrics.httpErrorTotal.inc({ method: req.method, route, code: err.code });
      sendError(res, {
        statusCode: err.statusCode,
        code: err.code,
        message: err.message,
        details: err.details,
      });
      return;
    }

    // Handle JSON body parse errors / payload too large safely
    const typed = err as { type?: string; status?: number; message?: string };
    if (typed?.type === 'entity.too.large' || typed?.status === 413) {
      metrics.httpErrorTotal.inc({ method: req.method, route, code: 'PAYLOAD_TOO_LARGE' });
      sendError(res, {
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds maximum allowed size',
      });
      return;
    }

    logger.error(
      { err, requestId: req.requestId, method: req.method, path: req.originalUrl },
      'Unhandled API error',
    );
    metrics.httpErrorTotal.inc({ method: req.method, route, code: 'INTERNAL_ERROR' });

    sendError(res, {
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred',
    });
  };
}

