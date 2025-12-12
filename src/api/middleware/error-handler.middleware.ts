import { Request, Response, NextFunction } from 'express';
import { isAppError, AppError } from '../../shared/errors';
import { createLogger } from '../../shared/logging';

const logger = createLogger('ErrorHandler');

export function errorHandler(err: Error | AppError, _req: Request, res: Response, _next: NextFunction): void {
  if (isAppError(err)) {
    logger.error(`[${err.code}] ${err.message}`, err);

    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && { details: err.details }),
      },
    });
  } else {
    logger.error('Unhandled error', err);

    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
}
