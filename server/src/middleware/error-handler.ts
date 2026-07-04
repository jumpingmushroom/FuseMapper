import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error('Error:', err);

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      details: err.errors,
    });
  }

  // Map common Prisma errors to actionable HTTP responses instead of bare 500s.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        // Unique constraint violation (e.g. two rows sharing a position, or
        // two fuses sharing a slot number in the same panel).
        const target = err.meta?.target;
        const fields = Array.isArray(target) ? target.join(', ') : String(target ?? '');
        return res.status(409).json({
          success: false,
          message: fields
            ? `That value is already taken (${fields}). Choose a different one.`
            : 'That value is already taken. Choose a different one.',
          code: err.code,
        });
      }
      case 'P2025':
        // Record required for an update/delete was not found.
        return res.status(404).json({
          success: false,
          message: 'The requested record was not found.',
          code: err.code,
        });
      case 'P2003':
        // Foreign-key constraint failed (referenced record does not exist).
        return res.status(400).json({
          success: false,
          message: 'Referenced record does not exist.',
          code: err.code,
        });
    }
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}
