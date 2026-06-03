import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { AppError, sendError } from './errors';
import { createLogger } from './logger';

const httpLogger = createLogger('http');

export function requestLogger(serviceName: string) {
  const log = createLogger(serviceName);
  return (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      log.info(`${req.method} ${req.originalUrl}`, {
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  };
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new AppError(400, 'Validation failed', 'VALIDATION_ERROR', result.error.flatten())
      );
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError(400, 'Invalid query parameters', 'VALIDATION_ERROR', result.error.flatten())
      );
    }
    (req as Request & { validatedQuery: T }).validatedQuery = result.data;
    next();
  };
}

/** Requires explicit confirmation before destructive actions (delete, logout). */
export function requireConfirmation(actionLabel: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const confirmed =
      req.body?.confirm === true ||
      req.headers['x-confirm-action'] === 'true';

    if (!confirmed) {
      return next(
        new AppError(428, `Confirmation required: ${actionLabel}`, 'CONFIRMATION_REQUIRED', {
          message: `Set confirm: true in request body or X-Confirm-Action: true header before ${actionLabel}.`,
          alert: `Are you sure you want to ${actionLabel}? This action will be logged.`,
        })
      );
    }
    next();
  };
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (!(err instanceof AppError)) {
    httpLogger.error('Unhandled error', { error: String(err) });
  }
  sendError(res, err);
}

export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<void | unknown>
) {
  return (req: T, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
