import { Response } from 'express';

/**
 * Standardized application exception class representing expected or operational errors.
 * Encapsulates status code, application-specific error code, and optional contextual metadata.
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    // Restore prototype chain for correct instanceof checks post-transpilation
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Express middleware helper to structure and serialize application and unhandled errors.
 * Safeguards system integrity by redacting stack traces and raw error messages
 * from internal server errors (500) before delivering response to clients.
 *
 * @param res Express HTTP response object.
 * @param err Caught error object of any type.
 */
export function sendError(res: Response, err: unknown) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code ?? 'ERROR',
        message: err.message,
        details: err.details,
      },
    });
  }

  // Log unhandled exceptions to system output for traceability and monitoring
  console.error(err);
  
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}

