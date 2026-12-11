import type { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  // Format Zod validation errors cleanly into human-readable messages instead of raw JSON arrays
  const zodErr = err as { name?: string; issues?: Array<{ path?: (string | number)[]; message?: string }> };
  if (zodErr?.name === 'ZodError' && Array.isArray(zodErr.issues)) {
    const readable = zodErr.issues
      .map((i) => {
        const field = (i.path || [])
          .join('.')
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, (c) => c.toUpperCase())
          .trim();
        return field ? `${field}: ${i.message}` : i.message || 'Invalid input';
      })
      .join(' · ');
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: readable || 'Please check the highlighted form fields.',
        details: zodErr.issues,
      },
    });
    return;
  }

  const pgErr = err as { code?: string; detail?: string; message?: string };
  if (pgErr?.code === '23505') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A conflicting record already exists.',
        details: pgErr.detail,
      },
    });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: pgErr?.message || 'An unexpected error occurred.',
    },
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

