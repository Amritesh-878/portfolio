import { describe, expect, it } from 'vitest';

import type { AskOutcome } from '@/components/site/rag-lab/run';
import {
  type Turn,
  canContinue,
  canRetry,
  followUpFor,
  historyFor,
  isThinking,
  otherArchitecture,
  sessionReducer,
  takesHistory,
} from '@/components/site/rag-lab/session';
import { catalogFixture, doneJob } from '@/lib/rag-lab/__tests__/fixtures';
import type { AnswerRecord, Architecture } from '@/lib/rag-lab/schema';

const FOLLOW_UP = 'What kind of planets was it looking for?';
const KEPLER = 'What is the Kepler space telescope?';

function architectures(): Architecture[] {
  return catalogFixture().architectures.map((entry) =>
    entry.id === 'memory'
      ? { ...entry, samples: [{ question: KEPLER, follow_up: FOLLOW_UP }] }
      : entry,
  );
}

function record(architecture: string, answer: string): AnswerRecord {
  const job = doneJob();
  if (job.status !== 'done') throw new Error('fixture is not done');
  return { ...job.record, architecture, answer };
}

function done(architecture: string, answer = 'An answer.'): AskOutcome {
  return { kind: 'done', record: record(architecture, answer) };
}

function answeredTurn(
  id: number,
  question: string,
  lanes: { architecture: string; outcome: AskOutcome }[],
): Turn {
  return {
    id,
    question,
    history: null,
    lanes: lanes.map(({ architecture, outcome }) => ({
      architecture,
      state: { phase: 'finished', outcome },
    })),
  };
}

describe('sessionReducer', () => {
  it('adds a turn with every lane queued', () => {
    const turns = sessionReducer([], {
      type: 'ask',
      id: 1,
      question: 'q',
      architectures: ['simple', 'crag'],
      history: null,
    });
    expect(turns).toHaveLength(1);
    expect(turns[0].lanes.map((lane) => lane.state.phase)).toEqual([
      'queued',
      'queued',
    ]);
  });

  it('moves one lane through thinking to finished', () => {
    let turns = sessionReducer([], {
      type: 'ask',
      id: 1,
      question: 'q',
      architectures: ['simple', 'crag'],
      history: null,
    });
    turns = sessionReducer(turns, { type: 'start', turnId: 1, lane: 0, at: 5 });
    expect(turns[0].lanes[0].state).toEqual({
      phase: 'thinking',
      startedAt: 5,
    });
    expect(isThinking(turns)).toBe(true);
    turns = sessionReducer(turns, {
      type: 'finish',
      turnId: 1,
      lane: 0,
      outcome: { kind: 'busy' },
    });
    turns = sessionReducer(turns, { type: 'skip', turnId: 1, lane: 1 });
    expect(turns[0].lanes.map((lane) => lane.state.phase)).toEqual([
      'finished',
      'skipped',
    ]);
    expect(isThinking(turns)).toBe(false);
  });

  it('ignores an aborted finish', () => {
    const turns = sessionReducer(
      sessionReducer([], {
        type: 'ask',
        id: 1,
        question: 'q',
        architectures: ['simple'],
        history: null,
      }),
      { type: 'start', turnId: 1, lane: 0, at: 1 },
    );
    const after = sessionReducer(turns, {
      type: 'finish',
      turnId: 1,
      lane: 0,
      outcome: { kind: 'aborted' },
    });
    expect(after).toBe(turns);
  });
});

describe('compare and retry rules', () => {
  it('asks the second architecture only after an answer', () => {
    expect(canContinue(done('simple'))).toBe(true);
    expect(canContinue({ kind: 'local', reason: 'meta', answer: 'x' })).toBe(
      true,
    );
    expect(canContinue({ kind: 'busy' })).toBe(false);
    expect(canContinue({ kind: 'gave_up', budgetS: 180 })).toBe(false);
  });

  it.each<[AskOutcome, boolean]>([
    [{ kind: 'busy' }, true],
    [{ kind: 'failed', code: 'upstream_busy' }, true],
    [{ kind: 'lost', code: 'job_expired' }, true],
    [{ kind: 'gave_up', budgetS: 180 }, true],
    [{ kind: 'unavailable', code: 'not_ready', retryAfterS: 10 }, true],
    [{ kind: 'unavailable', code: 'store_mismatch', retryAfterS: null }, false],
    [{ kind: 'unavailable', code: 'not_configured', retryAfterS: null }, false],
    [{ kind: 'daily_cap', retryAfterS: 100 }, false],
    [{ kind: 'visitor_limit', retryAfterS: 100 }, false],
    [{ kind: 'rate_limited', retryAfterS: 40 }, false],
    [{ kind: 'rejected', message: 'm' }, false],
  ])('offers a retry for %o: %s', (outcome, expected) => {
    expect(canRetry(outcome)).toBe(expected);
  });

  it('never lets both lanes share an architecture', () => {
    const list = architectures();
    expect(otherArchitecture(list, 'simple', 'crag')).toBe('crag');
    expect(otherArchitecture(list, 'simple', 'simple')).toBe('memory');
  });
});

describe('history', () => {
  it('only the memory architecture takes history, by its follow-up samples', () => {
    const list = architectures();
    expect(list.filter(takesHistory).map((entry) => entry.id)).toEqual([
      'memory',
    ]);
  });

  it('is empty when there is no earlier answer on that architecture', () => {
    expect(historyFor([], 'memory')).toBeNull();
    const turns = [
      answeredTurn(1, KEPLER, [
        { architecture: 'simple', outcome: done('simple') },
      ]),
    ];
    expect(historyFor(turns, 'memory')).toBeNull();
  });

  it('carries the trailing answered exchanges, oldest first', () => {
    const turns = [
      answeredTurn(1, KEPLER, [
        { architecture: 'memory', outcome: done('memory', 'A telescope.') },
      ]),
    ];
    expect(historyFor(turns, 'memory')).toEqual([
      { role: 'user', content: KEPLER },
      { role: 'assistant', content: 'A telescope.' },
    ]);
  });

  it('stops at a turn on another architecture or a compare', () => {
    const turns = [
      answeredTurn(1, 'old', [
        { architecture: 'memory', outcome: done('memory') },
      ]),
      answeredTurn(2, 'cmp', [
        { architecture: 'memory', outcome: done('memory') },
        { architecture: 'crag', outcome: done('crag') },
      ]),
      answeredTurn(3, 'new', [
        { architecture: 'memory', outcome: done('memory') },
      ]),
    ];
    expect(historyFor(turns, 'memory')?.map((turn) => turn.content)).toEqual([
      'new',
      'An answer.',
    ]);
  });

  it('keeps at most six turns and clips each to 600 code points', () => {
    const long = 'x'.repeat(700);
    const turns = [1, 2, 3, 4].map((id) =>
      answeredTurn(id, `q${id}`, [
        { architecture: 'memory', outcome: done('memory', long) },
      ]),
    );
    const history = historyFor(turns, 'memory') ?? [];
    expect(history).toHaveLength(6);
    expect(history[0].content).toBe('q2');
    expect(Array.from(history[1].content)).toHaveLength(600);
  });
});

describe('followUpFor', () => {
  it('offers the sample follow-up after its memory question is answered', () => {
    const turn = answeredTurn(1, KEPLER, [
      { architecture: 'memory', outcome: done('memory') },
    ]);
    expect(followUpFor(turn, architectures())).toBe(FOLLOW_UP);
  });

  it('offers nothing for a typed question or a failed answer', () => {
    const list = architectures();
    expect(
      followUpFor(
        answeredTurn(1, 'typed', [
          { architecture: 'memory', outcome: done('memory') },
        ]),
        list,
      ),
    ).toBeNull();
    expect(
      followUpFor(
        answeredTurn(1, KEPLER, [
          { architecture: 'memory', outcome: { kind: 'busy' } },
        ]),
        list,
      ),
    ).toBeNull();
  });
});
