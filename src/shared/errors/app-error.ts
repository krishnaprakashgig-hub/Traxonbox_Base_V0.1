export enum ErrorCode {
  BAD_REQUEST = 'BAD_REQUEST',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public readonly details?: Record<string, any>;

  constructor(
    message: string,
    statusCode: number,
    code: ErrorCode,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;

    Object.setPrototypeOf(this, AppError.prototype);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static badRequest(message: string, details?: Record<string, any>): AppError {
    return new AppError(message, 400, ErrorCode.BAD_REQUEST, details);
  }

  static unauthorized(message = 'Unauthorized'): AppError {
    return new AppError(message, 401, ErrorCode.UNAUTHORIZED);
  }

  static forbidden(message = 'Forbidden'): AppError {
    return new AppError(message, 403, ErrorCode.FORBIDDEN);
  }

  static notFound(message = 'Not Found'): AppError {
    return new AppError(message, 404, ErrorCode.NOT_FOUND);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static conflict(message: string, details?: Record<string, any>): AppError {
    return new AppError(message, 409, ErrorCode.CONFLICT, details);
  }

  static internalServerError(message = 'Internal Server Error'): AppError {
    return new AppError(message, 500, ErrorCode.INTERNAL_SERVER_ERROR);
  }

  static serviceUnavailable(message = 'Service Unavailable'): AppError {
    return new AppError(message, 503, ErrorCode.SERVICE_UNAVAILABLE);
  }

  static rateLimitExceeded(message = 'Rate limit exceeded'): AppError {
    return new AppError(message, 429, ErrorCode.RATE_LIMIT_EXCEEDED);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static validationError(message: string, details?: Record<string, any>): AppError {
    return new AppError(message, 400, ErrorCode.VALIDATION_ERROR, details);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
