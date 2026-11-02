import type { ApiErrorBody, ApiErrorCode } from '@/lib/rag-lab/schema';

export type IssuedErrorCode = Extract<
  ApiErrorCode,
  | 'bad_request'
  | 'bad_visitor'
  | 'unknown_architecture'
  | 'question_empty'
  | 'question_too_long'
  | 'bad_history'
  | 'job_not_found'
  | 'rate_limited'
  | 'not_configured'
  | 'space_unavailable'
>;

// Space codes reuse the Space's own fixed text, so the page reads one wording per code.
const ISSUED_ERRORS: Record<
  IssuedErrorCode,
  { status: number; message: string }
> = {
  bad_request: { status: 400, message: 'The request body is not a valid ask.' },
  bad_visitor: {
    status: 400,
    message: 'The visitor id header is missing or malformed.',
  },
  unknown_architecture: {
    status: 400,
    message: 'That architecture is not one of the eight.',
  },
  question_empty: { status: 422, message: 'The question is empty.' },
  question_too_long: {
    status: 422,
    message: 'The question is longer than 500 characters.',
  },
  bad_history: {
    status: 422,
    message:
      'The history has too many turns, or a turn is malformed or too long.',
  },
  job_not_found: { status: 404, message: 'No answer is held under that id.' },
  rate_limited: {
    status: 429,
    message: 'Too many questions in a short window. Give it a minute.',
  },
  not_configured: {
    status: 503,
    message: 'The demo backend is not configured on this deployment.',
  },
  space_unavailable: {
    status: 502,
    message: 'The demo backend did not answer. It may be waking up.',
  },
};

export function replyJson(
  body: unknown,
  status: number,
  retryAfterS: number | null = null,
): Response {
  const headers: Record<string, string> = { 'cache-control': 'no-store' };
  if (retryAfterS !== null) headers['retry-after'] = String(retryAfterS);
  return Response.json(body, { status, headers });
}

export function issuedError(
  code: IssuedErrorCode,
  retryAfterS: number | null = null,
): { status: number; body: ApiErrorBody } {
  const { status, message } = ISSUED_ERRORS[code];
  return {
    status,
    body: { error: { code, message, retry_after_s: retryAfterS } },
  };
}

export type SpaceReply<T> =
  | { ok: true; status: number; body: T }
  | { ok: false; status: number; body: ApiErrorBody };

export function unavailableReply(): SpaceReply<never> {
  return { ok: false, ...issuedError('space_unavailable') };
}

// The Space's status and body pass through as they came; Retry-After mirrors the body, as the Space sends it.
export function forward<T>(reply: SpaceReply<T>): Response {
  return reply.ok
    ? replyJson(reply.body, reply.status)
    : replyJson(reply.body, reply.status, reply.body.error.retry_after_s);
}

export function errorResponse(
  code: IssuedErrorCode,
  retryAfterS: number | null = null,
): Response {
  const { status, body } = issuedError(code, retryAfterS);
  return replyJson(body, status, retryAfterS);
}
