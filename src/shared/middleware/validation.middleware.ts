import { Request, Response, NextFunction } from 'express';
import { validate, ValidationError } from 'class-validator';
import { plainToClass } from 'class-transformer';
import { AppError } from '../errors';

export function createValidationMiddleware<T extends object>(dtoClass: new () => T) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const object = plainToClass(dtoClass, req.body);
    const errors = await validate(object);

    if (errors.length > 0) {
      const details = formatValidationErrors(errors);
      next(AppError.validationError('Validation failed', details));
    } else {
      next();
    }
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatValidationErrors(errors: ValidationError[]): Record<string, any> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result: Record<string, any> = {};

  errors.forEach((error) => {
    if (error.property) {
      result[error.property] = error.constraints || {};
    }
  });

  return result;
}

export function validateBodyMiddleware<T extends object>(dtoClass: new () => T): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  return createValidationMiddleware(dtoClass);
}
