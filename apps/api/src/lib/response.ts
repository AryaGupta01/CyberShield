import type { Response } from 'express';
import type { ApiErrorCode, ApiErrorDetail, ApiMeta } from '@cybershield/types';

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  extraMeta: Partial<ApiMeta> = {},
): void {
  const requestId = res.locals.requestId as string | undefined;
  res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId: requestId ?? 'unknown',
      ...extraMeta,
    },
  });
}

export function sendError(
  res: Response,
  params: {
    statusCode: number;
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  },
): void {
  const requestId = res.locals.requestId as string | undefined;
  res.status(params.statusCode).json({
    success: false,
    error: {
      code: params.code,
      message: params.message,
      details: params.details ?? [],
    },
    meta: {
      requestId: requestId ?? 'unknown',
    },
  });
}

