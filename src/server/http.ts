import type { z } from 'zod';

import type { ApiError } from '@/shared/requests';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } } satisfies ApiError, { status });
}

type Handler<P> = (request: Request, params: P) => Promise<Response>;

/**
 * Wraps an API route handler: HttpErrors become `{ error: { code, message } }` JSON responses,
 * anything else is logged and becomes a 500 without leaking details.
 */
export function route<P = Record<string, string>>(handler: Handler<P>): Handler<P> {
  return async (request, params) => {
    try {
      return await handler(request, params);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error.status, error.code, error.message);
      console.error(`[api] ${request.method} ${new URL(request.url).pathname} failed`, error);
      return errorResponse(500, 'internal_error', 'Something went wrong on the server. Please try again.');
    }
  };
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, 'invalid_json', 'The request body must be JSON.');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join('.');
    throw new HttpError(400, 'invalid_input', field ? `${field}: ${issue?.message}` : 'Invalid input.');
  }
  return parsed.data;
}
