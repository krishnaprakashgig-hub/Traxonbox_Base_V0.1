import { AppError, ErrorCode, isAppError } from '../app-error';

describe('AppError', () => {
  it('should create a bad request error', () => {
    const error = AppError.badRequest('Invalid input');
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe(ErrorCode.BAD_REQUEST);
    expect(error.message).toBe('Invalid input');
  });

  it('should create an unauthorized error', () => {
    const error = AppError.unauthorized();
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  it('should create a forbidden error', () => {
    const error = AppError.forbidden();
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe(ErrorCode.FORBIDDEN);
  });

  it('should create a not found error', () => {
    const error = AppError.notFound();
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe(ErrorCode.NOT_FOUND);
  });

  it('should create a conflict error', () => {
    const error = AppError.conflict('Resource already exists');
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe(ErrorCode.CONFLICT);
  });

  it('should create a validation error with details', () => {
    const details = { field: 'email', issue: 'invalid format' };
    const error = AppError.validationError('Validation failed', details);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe(ErrorCode.VALIDATION_ERROR);
    expect(error.details).toEqual(details);
  });

  it('should identify app errors correctly', () => {
    const error = AppError.badRequest('Test');
    expect(isAppError(error)).toBe(true);
    expect(isAppError(new Error('Regular error'))).toBe(false);
  });
});
