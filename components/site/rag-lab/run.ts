import {
  type AnswerRecord,
  type ApiError,
  type HistoryTurn,
  type LocalAnswer,
  isApiErrorBody,
  isJobView,
  isLocalAnswer,
} from '@/lib/rag-lab/schema';

export const ASK_PATH = '/api/rag-lab/ask';
export const JOB_PATH = '/api/rag-lab/job';

// The contract's give-up floor, stretched for an architecture whose p90 is already long.
export const GIVE_UP_FLOOR_S = 180;
// A zero or missing poll_after_s must not turn the poll into a tight loop.
const MIN_POLL_S = 1;

export type UnavailableCode =
  'not_ready' | 'store_mismatch' | 'space_unavailable' | 'not_configured';

export type AskOutcome =
  | { kind: 'done'; record: AnswerRecord }
  | { kind: 'local'; reason: LocalAnswer['reason']; answer: string }
  | { kind: 'busy' }
  | { kind: 'failed'; code: 'upstream_busy' | 'internal_error' }
  | { kind: 'rate_limited'; retryAfterS: number | null }
  | { kind: 'daily_cap'; retryAfterS: number | null }
  | { kind: 'visitor_limit'; retryAfterS: number | null }
  | { kind: 'lost'; code: 'job_not_found' | 'job_expired' }
  | { kind: 'unavailable'; code: UnavailableCode; retryAfterS: number | null }
  | { kind: 'gave_up'; budgetS: number }
  | { kind: 'rejected'; message: string }
  | { kind: 'aborted' };

export type AskStep =
  | { kind: 'admitted'; jobId: string; pollAfterS: number }
  | { kind: 'final'; outcome: AskOutcome };

export type PollStep =
  | { kind: 'running'; pollAfterS: number }
  | { kind: 'transient' }
  | { kind: 'final'; outcome: AskOutcome };

export interface RunInput {
  architecture: string;
  question: string;
  history: HistoryTurn[] | null;
  slowS: number;
}

export interface Posted {
  status: number;
  body: unknown;
}

export interface RunDeps {
  post: (path: string, body: unknown, signal: AbortSignal) => Promise<Posted>;
  now: () => number;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  whenVisible: (signal: AbortSignal) => Promise<void>;
}

const SPACE_DOWN: AskOutcome = {
  kind: 'unavailable',
  code: 'space_unavailable',
  retryAfterS: null,
};

export function giveUpBudgetS(slowS: number): number {
  return Math.max(GIVE_UP_FLOOR_S, slowS * 2);
}

export function errorOutcome(error: ApiError): AskOutcome {
  const retryAfterS = error.retry_after_s;
  switch (error.code) {
    case 'busy':
      return { kind: 'busy' };
    case 'rate_limited':
    case 'daily_cap':
    case 'visitor_limit':
      return { kind: error.code, retryAfterS };
    case 'not_ready':
    case 'store_mismatch':
    case 'space_unavailable':
    case 'not_configured':
      return { kind: 'unavailable', code: error.code, retryAfterS };
    case 'upstream_busy':
    case 'internal_error':
      return { kind: 'failed', code: error.code };
    case 'job_not_found':
    case 'job_expired':
      return { kind: 'lost', code: error.code };
    default:
      return { kind: 'rejected', message: error.message };
  }
}

function pollSeconds(value: number): number {
  return Math.max(MIN_POLL_S, value);
}

export function readAskReply(status: number, body: unknown): AskStep {
  if (status === 200 && isLocalAnswer(body)) {
    return {
      kind: 'final',
      outcome: { kind: 'local', reason: body.reason, answer: body.answer },
    };
  }
  if ((status === 200 || status === 202) && isJobView(body)) {
    switch (body.status) {
      case 'running':
        return {
          kind: 'admitted',
          jobId: body.job_id,
          pollAfterS: pollSeconds(body.poll_after_s),
        };
      case 'done':
        return {
          kind: 'final',
          outcome: { kind: 'done', record: body.record },
        };
      case 'failed':
        return { kind: 'final', outcome: errorOutcome(body.error) };
    }
  }
  if (isApiErrorBody(body)) {
    return { kind: 'final', outcome: errorOutcome(body.error) };
  }
  return { kind: 'final', outcome: SPACE_DOWN };
}

export function readPollReply(status: number, body: unknown): PollStep {
  if ((status === 200 || status === 202) && isJobView(body)) {
    switch (body.status) {
      case 'running':
        return { kind: 'running', pollAfterS: pollSeconds(body.poll_after_s) };
      case 'done':
        return {
          kind: 'final',
          outcome: { kind: 'done', record: body.record },
        };
      case 'failed':
        return { kind: 'final', outcome: errorOutcome(body.error) };
    }
  }
  // A poll that cannot reach the Space is retried until the budget runs out; the job may still be running.
  if (!isApiErrorBody(body) || body.error.code === 'space_unavailable') {
    return { kind: 'transient' };
  }
  return { kind: 'final', outcome: errorOutcome(body.error) };
}

async function poll(
  jobId: string,
  deps: RunDeps,
  signal: AbortSignal,
): Promise<PollStep> {
  try {
    const reply = await deps.post(JOB_PATH, { job_id: jobId }, signal);
    return readPollReply(reply.status, reply.body);
  } catch (error) {
    // fetch rejects with TypeError when the network drops; an abort is handled by the caller.
    if (error instanceof TypeError && !signal.aborted)
      return { kind: 'transient' };
    throw error;
  }
}

// The give-up clock starts at admission, so time spent waiting for a free slot never counts against the job.
async function pollUntilDone(
  jobId: string,
  firstPollAfterS: number,
  slowS: number,
  deps: RunDeps,
  signal: AbortSignal,
): Promise<AskOutcome> {
  const admittedAt = deps.now();
  const budgetS = giveUpBudgetS(slowS);
  let pollAfterS = firstPollAfterS;
  for (;;) {
    const remainingMs = budgetS * 1000 - (deps.now() - admittedAt);
    if (remainingMs <= 0) return { kind: 'gave_up', budgetS };
    await deps.sleep(Math.min(pollAfterS * 1000, remainingMs), signal);
    await deps.whenVisible(signal);
    const step = await poll(jobId, deps, signal);
    if (step.kind === 'final') return step.outcome;
    if (step.kind === 'running') pollAfterS = step.pollAfterS;
  }
}

export async function runAsk(
  input: RunInput,
  deps: RunDeps,
  signal: AbortSignal,
): Promise<AskOutcome> {
  try {
    const reply = await deps.post(
      ASK_PATH,
      {
        architecture: input.architecture,
        question: input.question,
        history: input.history,
      },
      signal,
    );
    const step = readAskReply(reply.status, reply.body);
    if (step.kind === 'final') return step.outcome;
    return await pollUntilDone(
      step.jobId,
      step.pollAfterS,
      input.slowS,
      deps,
      signal,
    );
  } catch (error) {
    if (signal.aborted) return { kind: 'aborted' };
    if (error instanceof TypeError) return SPACE_DOWN;
    throw error;
  }
}
