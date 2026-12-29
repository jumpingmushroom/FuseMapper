import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodIssue } from 'zod';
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

// 'mainBreakerDeviceUrl' -> 'Main breaker device URL', 'roomId' -> 'Room'
function fieldName(path: (string | number)[]): string {
  const key = path.filter(part => typeof part === 'string').at(-1);
  if (!key) return 'Value';
  if (key === 'maxFuses') return 'Slots';
  const words = String(key)
    .replace(/Id$/, '')
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase()
    .replace(/\b(url|spd)\b/g, word => word.toUpperCase());
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function describeIssue(issue: ZodIssue): string {
  const field = fieldName(issue.path);
  switch (issue.code) {
    case 'invalid_union':
      return describeIssue(issue.unionErrors[0].issues[0]);
    case 'invalid_type':
      if (issue.received === 'undefined' || issue.received === 'null') return `${field} is required.`;
      if (issue.expected === 'integer') return `${field} must be a whole number.`;
      return `${field} must be ${issue.expected === 'string' ? 'text' : `a ${issue.expected}`}.`;
    case 'too_small':
      if (issue.type !== 'string') return `${field} must be at least ${issue.minimum}.`;
      return issue.minimum === 1 ? `${field} is required.` : `${field} must be at least ${issue.minimum} characters.`;
    case 'too_big':
      return issue.type === 'string'
        ? `${field} can be at most ${issue.maximum} characters.`
        : `${field} can be at most ${issue.maximum}.`;
    case 'invalid_string':
      return issue.validation === 'url'
        ? `${field} must be a full web address, like https://example.com.`
        : `${field} isn't in a valid format.`;
    default:
      return `${field} isn't a valid value.`;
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
      message: describeIssue(err.issues[0]),
      details: err.errors,
    });
  }

  // Map common Prisma errors to actionable HTTP responses instead of bare 500s.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        // Unique constraint violation (e.g. two rows sharing a position, or
        // two fuses sharing a slot number in the same panel).
        const target = String(err.meta?.target ?? '');
        let message = 'That value is already used. Choose another.';
        if (/slot/i.test(target)) message = 'That slot number is already used in this panel. Choose another.';
        else if (/position/i.test(target)) message = 'That row position is already used in this panel. Choose another.';
        return res.status(409).json({
          success: false,
          message,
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
