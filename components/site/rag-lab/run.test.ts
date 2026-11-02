import { describe, expect, it, vi } from 'vitest';

import {
  ASK_PATH,
  JOB_PATH,
  type Posted,
  type RunDeps,
  type RunInput,
  giveUpBudgetS,
  readAskReply,
  readPollReply,
  runAsk,
} from '@/components/site/rag-lab/run';
import {
  JOB_ID,
  doneJob,
  failedJob,
  runningJob,
  spaceError,
} from '@/lib/rag-lab/__tests__/fixtures';

const INPUT: RunInput = {
  architecture: 'agentic',
  question: 'What did Voyager 1 carry?',
  history: null,
  slowS: 67,
};

interface Script {
  ask: Posted | (() => Posted);
  polls?: Posted[];
  askTakesMs?: number;
  hiddenForMs?: number;
}

function fakeDeps(script: Script) {
  let clock = 0;
  const polls = [...(script.polls ?? [])];
  const sleeps: number[] = [];
  const post = vi.fn(async (path: string): Promise<Posted> => {
    if (path === ASK_PATH) {
      clock += script.askTakesMs ?? 0;
      return typeof script.ask === 'function' ? script.ask() : script.ask;
    }
    const next = polls.length > 1 ? polls.shift() : polls[0];
    if (!next) throw new Error('no poll scripted');
    return next;
  });
  const deps: RunDeps = {
    post,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    whenVisible: async () => {
      clock += script.hiddenForMs ?? 0;
    },
  };
  const pollCount = () =>
    post.mock.calls.filter(([path]) => path === JOB_PATH).length;
  return { deps, post, sleeps, pollCount, elapsed: () => clock };
}

const running = (pollAfterS = 2): Posted => ({
  status: 202,
  body: { ...runningJob(), poll_after_s: pollAfterS },
});
const done: Posted = { status: 200, body: doneJob() };

function refusal(status: number, code: string, retryAfterS: number | null) {
  return { status, body: spaceError(code, `${code} message`, retryAfterS) };
}

function signal(): AbortSignal {
  return new AbortController().signal;
}

describe('giveUpBudgetS', () => {
  it('never drops below 180 s', () => {
    expect(giveUpBudgetS(11)).toBe(180);
    expect(giveUpBudgetS(90)).toBe(180);
  });

  it('stretches to twice a long p90', () => {
    expect(giveUpBudgetS(120)).toBe(240);
  });
});

describe('runAsk', () => {
  it('returns a finished answer without polling', async () => {
    const { deps, pollCount } = fakeDeps({ ask: done });
    const outcome = await runAsk(INPUT, deps, signal());
    expect(outcome.kind).toBe('done');
    expect(pollCount()).toBe(0);
  });

  it('sends the architecture, question and history to the ask route', async () => {
    const { deps, post } = fakeDeps({ ask: done });
    const history = [
      { role: 'user' as const, content: 'q' },
      { role: 'assistant' as const, content: 'a' },
    ];
    await runAsk({ ...INPUT, history }, deps, signal());
    expect(post).toHaveBeenCalledWith(
      ASK_PATH,
      { architecture: 'agentic', question: INPUT.question, history },
      expect.any(AbortSignal),
    );
  });

  it('polls a 202 with the job id in the body until it is done', async () => {
    const { deps, post, pollCount } = fakeDeps({
      ask: running(),
      polls: [running(), running(), done],
    });
    const outcome = await runAsk(INPUT, deps, signal());
    expect(outcome.kind).toBe('done');
    expect(pollCount()).toBe(3);
    expect(post).toHaveBeenLastCalledWith(
      JOB_PATH,
      { job_id: JOB_ID },
      expect.any(AbortSignal),
    );
  });

  it('treats a 200 running view like a 202', async () => {
    const { deps } = fakeDeps({
      ask: { status: 200, body: runningJob() },
      polls: [done],
    });
    expect((await runAsk(INPUT, deps, signal())).kind).toBe('done');
  });

  it('waits the poll_after_s the server gives, not a fixed interval', async () => {
    const { deps, sleeps } = fakeDeps({
      ask: running(3),
      polls: [running(7), done],
    });
    await runAsk(INPUT, deps, signal());
    expect(sleeps).toEqual([3000, 7000]);
  });

  it('never polls faster than once a second', async () => {
    const { deps, sleeps } = fakeDeps({ ask: running(0), polls: [done] });
    await runAsk(INPUT, deps, signal());
    expect(sleeps).toEqual([1000]);
  });

  it('gives up once the budget runs out after admission', async () => {
    const { deps, pollCount, elapsed } = fakeDeps({
      ask: running(2),
      polls: [running(2)],
    });
    const outcome = await runAsk({ ...INPUT, slowS: 11 }, deps, signal());
    expect(outcome).toEqual({ kind: 'gave_up', budgetS: 180 });
    expect(pollCount()).toBe(90);
    expect(elapsed()).toBe(180_000);
  });

  it('starts the give-up clock at admission, not at send', async () => {
    const { deps, pollCount, elapsed } = fakeDeps({
      ask: running(2),
      polls: [running(2)],
      askTakesMs: 30_000,
    });
    await runAsk({ ...INPUT, slowS: 11 }, deps, signal());
    expect(pollCount()).toBe(90);
    expect(elapsed()).toBe(210_000);
  });

  it('uses twice slow_s when that is longer than the floor', async () => {
    const { deps } = fakeDeps({ ask: running(10), polls: [running(10)] });
    const outcome = await runAsk({ ...INPUT, slowS: 120 }, deps, signal());
    expect(outcome).toEqual({ kind: 'gave_up', budgetS: 240 });
  });

  it('polls once more when a hidden tab returns, and shows a 410 as lost', async () => {
    const { deps, pollCount } = fakeDeps({
      ask: running(2),
      polls: [refusal(410, 'job_expired', null)],
      hiddenForMs: 700_000,
    });
    const outcome = await runAsk(INPUT, deps, signal());
    expect(outcome).toEqual({ kind: 'lost', code: 'job_expired' });
    expect(pollCount()).toBe(1);
  });

  it('sends no poll while the tab is hidden, and exactly one when it returns', async () => {
    const { deps, pollCount } = fakeDeps({ ask: running(2), polls: [done] });
    let reveal: () => void = () => undefined;
    const hidden = new Promise<void>((resolve) => {
      reveal = resolve;
    });
    deps.whenVisible = () => hidden;
    const run = runAsk(INPUT, deps, signal());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(pollCount()).toBe(0);
    reveal();
    expect((await run).kind).toBe('done');
    expect(pollCount()).toBe(1);
  });

  it('shows a 404 poll as lost, not as a failure', async () => {
    const { deps } = fakeDeps({
      ask: running(),
      polls: [refusal(404, 'job_not_found', null)],
    });
    expect(await runAsk(INPUT, deps, signal())).toEqual({
      kind: 'lost',
      code: 'job_not_found',
    });
  });

  it('keeps polling through an unreachable Space or a dropped network', async () => {
    let calls = 0;
    const { deps } = fakeDeps({
      ask: running(),
      polls: [refusal(502, 'space_unavailable', null), done],
    });
    const post = deps.post;
    deps.post = async (path, body, sig) => {
      calls += 1;
      if (calls === 2) throw new TypeError('Failed to fetch');
      return post(path, body, sig);
    };
    expect((await runAsk(INPUT, deps, signal())).kind).toBe('done');
  });

  it('reports a busy refusal once and never retries it', async () => {
    const { deps, post } = fakeDeps({ ask: refusal(429, 'busy', 5) });
    expect(await runAsk(INPUT, deps, signal())).toEqual({ kind: 'busy' });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('maps a failed job by its error code', async () => {
    const upstream = fakeDeps({ ask: { status: 200, body: failedJob() } });
    expect(await runAsk(INPUT, upstream.deps, signal())).toEqual({
      kind: 'failed',
      code: 'upstream_busy',
    });
    const capped = fakeDeps({
      ask: running(),
      polls: [
        {
          status: 200,
          body: {
            ...failedJob(),
            error: { code: 'daily_cap', message: 'm', retry_after_s: null },
          },
        },
      ],
    });
    expect(await runAsk(INPUT, capped.deps, signal())).toEqual({
      kind: 'daily_cap',
      retryAfterS: null,
    });
  });

  it.each([
    [429, 'rate_limited', 40, { kind: 'rate_limited', retryAfterS: 40 }],
    [429, 'daily_cap', 41230, { kind: 'daily_cap', retryAfterS: 41230 }],
    [429, 'visitor_limit', 900, { kind: 'visitor_limit', retryAfterS: 900 }],
    [
      503,
      'not_ready',
      10,
      { kind: 'unavailable', code: 'not_ready', retryAfterS: 10 },
    ],
    [
      503,
      'store_mismatch',
      null,
      { kind: 'unavailable', code: 'store_mismatch', retryAfterS: null },
    ],
    [
      503,
      'not_configured',
      null,
      { kind: 'unavailable', code: 'not_configured', retryAfterS: null },
    ],
  ])('maps a %i %s refusal', async (status, code, retry, expected) => {
    const { deps } = fakeDeps({ ask: refusal(status, code, retry) });
    expect(await runAsk(INPUT, deps, signal())).toEqual(expected);
  });

  it('shows a validation refusal with the route message', async () => {
    const { deps } = fakeDeps({ ask: refusal(422, 'question_too_long', null) });
    expect(await runAsk(INPUT, deps, signal())).toEqual({
      kind: 'rejected',
      message: 'question_too_long message',
    });
  });

  it('passes a local answer through untouched', async () => {
    const { deps } = fakeDeps({
      ask: {
        status: 200,
        body: { status: 'local', reason: 'meta', answer: 'Hello.' },
      },
    });
    expect(await runAsk(INPUT, deps, signal())).toEqual({
      kind: 'local',
      reason: 'meta',
      answer: 'Hello.',
    });
  });

  it('reads a non-JSON platform error as an unreachable backend', async () => {
    const { deps } = fakeDeps({ ask: { status: 504, body: null } });
    expect(await runAsk(INPUT, deps, signal())).toEqual({
      kind: 'unavailable',
      code: 'space_unavailable',
      retryAfterS: null,
    });
  });

  it('reads a network failure on the ask as an unreachable backend', async () => {
    const { deps } = fakeDeps({
      ask: () => {
        throw new TypeError('Failed to fetch');
      },
    });
    expect((await runAsk(INPUT, deps, signal())).kind).toBe('unavailable');
  });

  it('stops polling and reports an abort when the page lets go', async () => {
    const controller = new AbortController();
    const { deps, pollCount } = fakeDeps({
      ask: running(),
      polls: [running()],
    });
    deps.sleep = async () => {
      controller.abort();
      throw new DOMException('cancelled', 'AbortError');
    };
    expect(await runAsk(INPUT, deps, controller.signal)).toEqual({
      kind: 'aborted',
    });
    expect(pollCount()).toBe(0);
  });
});

describe('reply readers', () => {
  it('reads an admitted job with its id and poll interval', () => {
    expect(readAskReply(202, runningJob())).toEqual({
      kind: 'admitted',
      jobId: JOB_ID,
      pollAfterS: 2,
    });
  });

  it('ignores a local answer that arrives with a non-200 status', () => {
    expect(
      readAskReply(500, { status: 'local', reason: 'meta', answer: 'x' }).kind,
    ).toBe('final');
  });

  it('treats an unparseable poll as transient', () => {
    expect(readPollReply(502, null)).toEqual({ kind: 'transient' });
  });
});
