export interface Sample {
  question: string;
  follow_up: string | null;
}

export interface Architecture {
  id: string;
  name: string;
  description: string;
  trace_line: string;
  max_calls: number;
  typical_s: number;
  slow_s: number;
  samples: Sample[];
}

export const META_INTENTS = [
  'what_is_this',
  'what_can_you_do',
  'which_should_i_pick',
  'what_do_you_know',
  'greeting',
] as const;

export type MetaIntent = (typeof META_INTENTS)[number];

export interface Catalog {
  corpus_line: string;
  meta_answers: Record<string, string>;
  architectures: Architecture[];
}

export interface Limits {
  visitor_calls_left: number;
  day_calls_left: number;
}

export interface ScoredContext {
  doc_id: string;
  chunk_id: string;
  score: number;
  text: string;
}

export interface Timings {
  retrieval: number;
  generation: number;
  total: number;
}

export interface Usage {
  llm_calls: number;
  prompt_tokens: number;
  completion_tokens: number;
}

export interface AnswerRecord {
  schema_version: number;
  architecture: string;
  question: string;
  answer: string;
  contexts: ScoredContext[];
  timings_ms: Timings;
  usage: Usage;
  extras: Record<string, unknown>;
}

export const SPACE_ERROR_CODES = [
  'unauthorized',
  'bad_visitor',
  'bad_request',
  'unknown_architecture',
  'question_empty',
  'question_too_long',
  'bad_history',
  'daily_cap',
  'visitor_limit',
  'busy',
  'not_ready',
  'store_mismatch',
  'job_not_found',
  'job_expired',
  'not_found',
  'upstream_busy',
  'internal_error',
] as const;

export type SpaceErrorCode = (typeof SPACE_ERROR_CODES)[number];

// Codes only the portfolio routes send; the Space never does.
export const ROUTE_ERROR_CODES = [
  'rate_limited',
  'not_configured',
  'space_unavailable',
] as const;

export type RouteErrorCode = (typeof ROUTE_ERROR_CODES)[number];

export type ApiErrorCode = SpaceErrorCode | RouteErrorCode;

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  retry_after_s: number | null;
}

export interface ApiErrorBody {
  error: ApiError;
}

interface JobBase {
  job_id: string;
  architecture: string;
  limits: Limits;
}

export type JobView = JobBase &
  (
    | { status: 'running'; poll_after_s: number }
    | { status: 'done'; record: AnswerRecord }
    | { status: 'failed'; error: ApiError }
  );

// An answer the ask route gives itself, so it never reaches the Space or costs anything.
export interface LocalAnswer {
  status: 'local';
  reason: 'meta' | 'injection';
  answer: string;
}

export interface WarmReply {
  ready: boolean;
}

export type AskReply = JobView | LocalAnswer | ApiErrorBody;

export type PollReply = JobView | ApiErrorBody;

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AskRequest {
  architecture: string;
  question: string;
  history: HistoryTurn[] | null;
}

export type AskRequestIssue =
  | 'bad_request'
  | 'unknown_architecture'
  | 'question_empty'
  | 'question_too_long'
  | 'bad_history';

export type AskParse =
  { ok: true; value: AskRequest } | { ok: false; code: AskRequestIssue };

export const MAX_QUESTION_CHARS = 500;
export const MAX_HISTORY_TURNS = 6;
export const MAX_TURN_CHARS = 600;
const ASK_FIELDS: ReadonlySet<string> = new Set([
  'architecture',
  'question',
  'history',
]);
const JOB_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isOneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return values.some((candidate) => candidate === value);
}

// Python's len counts code points, and the Space measures with it.
function codePoints(text: string): number {
  return Array.from(text).length;
}

function isSample(value: unknown): value is Sample {
  return (
    isRecord(value) &&
    isString(value.question) &&
    (value.follow_up === null || isString(value.follow_up))
  );
}

function isArchitecture(value: unknown): value is Architecture {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.description) &&
    isString(value.trace_line) &&
    isInteger(value.max_calls) &&
    isInteger(value.typical_s) &&
    isInteger(value.slow_s) &&
    Array.isArray(value.samples) &&
    value.samples.every(isSample)
  );
}

export function isCatalog(value: unknown): value is Catalog {
  return (
    isRecord(value) &&
    isString(value.corpus_line) &&
    isRecord(value.meta_answers) &&
    Object.values(value.meta_answers).every(isString) &&
    Array.isArray(value.architectures) &&
    value.architectures.length > 0 &&
    value.architectures.every(isArchitecture)
  );
}

function isLimits(value: unknown): value is Limits {
  return (
    isRecord(value) &&
    isInteger(value.visitor_calls_left) &&
    isInteger(value.day_calls_left)
  );
}

function isScoredContext(value: unknown): value is ScoredContext {
  return (
    isRecord(value) &&
    isString(value.doc_id) &&
    isString(value.chunk_id) &&
    isNumber(value.score) &&
    isString(value.text)
  );
}

function isTimings(value: unknown): value is Timings {
  return (
    isRecord(value) &&
    isInteger(value.retrieval) &&
    isInteger(value.generation) &&
    isInteger(value.total)
  );
}

function isUsage(value: unknown): value is Usage {
  return (
    isRecord(value) &&
    isInteger(value.llm_calls) &&
    isInteger(value.prompt_tokens) &&
    isInteger(value.completion_tokens)
  );
}

export function isAnswerRecord(value: unknown): value is AnswerRecord {
  return (
    isRecord(value) &&
    isInteger(value.schema_version) &&
    isString(value.architecture) &&
    isString(value.question) &&
    isString(value.answer) &&
    Array.isArray(value.contexts) &&
    value.contexts.every(isScoredContext) &&
    isTimings(value.timings_ms) &&
    isUsage(value.usage) &&
    isRecord(value.extras)
  );
}

export function isApiError(value: unknown): value is ApiError {
  return (
    isRecord(value) &&
    (isOneOf(SPACE_ERROR_CODES, value.code) ||
      isOneOf(ROUTE_ERROR_CODES, value.code)) &&
    isString(value.message) &&
    (value.retry_after_s === null || isNumber(value.retry_after_s))
  );
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return isRecord(value) && isApiError(value.error);
}

export function isJobView(value: unknown): value is JobView {
  if (
    !isRecord(value) ||
    !isString(value.job_id) ||
    !isString(value.architecture) ||
    !isLimits(value.limits)
  ) {
    return false;
  }
  switch (value.status) {
    case 'running':
      return isNumber(value.poll_after_s);
    case 'done':
      return isAnswerRecord(value.record);
    case 'failed':
      return isApiError(value.error);
    default:
      return false;
  }
}

export function isLocalAnswer(value: unknown): value is LocalAnswer {
  return (
    isRecord(value) &&
    value.status === 'local' &&
    (value.reason === 'meta' || value.reason === 'injection') &&
    isString(value.answer)
  );
}

export type JobParse =
  | { ok: true; jobId: string }
  | { ok: false; code: 'bad_request' | 'job_not_found' };

// A malformed id is refused here with the Space's own code, so nothing but a well-formed id reaches its URL path.
export function parseJobRequest(body: unknown): JobParse {
  if (
    !isRecord(body) ||
    Object.keys(body).length !== 1 ||
    !isString(body.job_id)
  ) {
    return { ok: false, code: 'bad_request' };
  }
  if (!JOB_ID_PATTERN.test(body.job_id)) {
    return { ok: false, code: 'job_not_found' };
  }
  return { ok: true, jobId: body.job_id };
}

function parseHistory(raw: unknown): HistoryTurn[] | null | undefined {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw) || raw.length > MAX_HISTORY_TURNS) return undefined;
  const turns: HistoryTurn[] = [];
  for (const turn of raw) {
    if (
      !isRecord(turn) ||
      Object.keys(turn).length !== 2 ||
      (turn.role !== 'user' && turn.role !== 'assistant') ||
      !isString(turn.content) ||
      turn.content.trim().length === 0 ||
      codePoints(turn.content) > MAX_TURN_CHARS
    ) {
      return undefined;
    }
    turns.push({ role: turn.role, content: turn.content });
  }
  return turns.length > 0 ? turns : null;
}

// Mirrors the Space's own checks and codes, so a body it would refuse never costs a limiter slot.
export function parseAskRequest(
  body: unknown,
  architectureIds: readonly string[],
): AskParse {
  if (
    !isRecord(body) ||
    Object.keys(body).some((key) => !ASK_FIELDS.has(key))
  ) {
    return { ok: false, code: 'bad_request' };
  }
  const { architecture, question } = body;
  if (!isString(architecture) || !isString(question)) {
    return { ok: false, code: 'bad_request' };
  }
  if (!architectureIds.includes(architecture)) {
    return { ok: false, code: 'unknown_architecture' };
  }
  const text = question.trim();
  if (text.length === 0) return { ok: false, code: 'question_empty' };
  if (codePoints(text) > MAX_QUESTION_CHARS) {
    return { ok: false, code: 'question_too_long' };
  }
  const history = parseHistory(body.history);
  if (history === undefined) return { ok: false, code: 'bad_history' };
  return { ok: true, value: { architecture, question: text, history } };
}
