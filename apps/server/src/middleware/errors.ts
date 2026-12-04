import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, code = 'BAD_REQUEST', details?: unknown) {
    super(400, code, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = 'CONFLICT') {
    super(409, code, message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = 'Payload exceeds maximum allowed size') {
    super(413, 'PAYLOAD_TOO_LARGE', message);
  }
}

export class RateLimitError extends AppError {
  constructor(public readonly retryAfterSec: number) {
    super(429, 'RATE_LIMITED', `Rate limit exceeded. Retry in ${retryAfterSec}s`);
  }
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id);
    return payload;
  });

  app.setErrorHandler((err, request, reply) => {
    const requestId = request.id;
    reply.header('x-request-id', requestId);

    if (err instanceof RateLimitError) {
      reply.header('Retry-After', String(err.retryAfterSec));
      return reply.code(429).send({
        error: { code: err.code, message: err.message, requestId },
      });
    }

    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({
        error: {
          code: err.code,
          message: err.message,
          requestId,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      });
    }

    if (err instanceof ZodError) {
      return reply.code(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          requestId,
          details: err.issues,
        },
      });
    }

    const fastifyCode = (err as { code?: string; statusCode?: number }).code;
    if (fastifyCode === 'FST_REQ_FILE_TOO_LARGE' || fastifyCode === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.code(413).send({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'Uploaded file exceeds size limit', requestId },
      });
    }

    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply.code(status).send({
        error: {
          code: fastifyCode ?? 'BAD_REQUEST',
          message: err instanceof Error ? err.message : 'Bad request',
          requestId,
        },
      });
    }

    request.log.error({ err, requestId }, 'Unhandled server error');
    return reply.code(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
        requestId,
      },
    });
  });
}
