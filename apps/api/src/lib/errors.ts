import type { ApiErrorCode, ApiErrorDetail } from '@cybershield/types';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(params: {
    statusCode: number;
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
    isOperational?: boolean;
  }) {
    super(params.message);
    this.name = 'AppError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.details = params.details ?? [];
    this.isOperational = params.isOperational ?? true;
  }

  static validation(message: string, details: ApiErrorDetail[] = []): AppError {
    return new AppError({ statusCode: 400, code: 'VALIDATION_ERROR', message, details });
  }

  static unauthorized(
    message = 'Authentication required',
    code: ApiErrorCode = 'UNAUTHORIZED',
  ): AppError {
    return new AppError({ statusCode: 401, code, message });
  }

  static forbidden(
    message = 'Insufficient permissions',
    code: ApiErrorCode = 'FORBIDDEN',
  ): AppError {
    return new AppError({ statusCode: 403, code, message });
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError({ statusCode: 404, code: 'NOT_FOUND', message });
  }

  static conflict(message = 'Resource conflict'): AppError {
    return new AppError({ statusCode: 409, code: 'CONFLICT', message });
  }

  static rateLimited(message = 'Too many requests'): AppError {
    return new AppError({ statusCode: 429, code: 'RATE_LIMITED', message });
  }

  static serviceUnavailable(message = 'Service temporarily unavailable'): AppError {
    return new AppError({ statusCode: 503, code: 'SERVICE_UNAVAILABLE', message });
  }
}
