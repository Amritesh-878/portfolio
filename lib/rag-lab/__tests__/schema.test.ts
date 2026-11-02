import { describe, expect, it } from 'vitest';
import {
  isApiErrorBody,
  isCatalog,
  isJobView,
  isLocalAnswer,
  parseAskRequest,
  parseJobRequest,
} from '@/lib/rag-lab/schema';
import {
  JOB_ID,
  catalogFixture,
  doneJob,
  failedJob,
  runningJob,
  spaceError,
} from './fixtures';

const IDS = catalogFixture().architectures.map((entry) => entry.id);

function turn(
  content: string,
  role = 'user',
): { role: string; content: string } {
  return { role, content };
}

describe('parseAskRequest', () => {
  it('accepts a valid ask and trims the question', () => {
    const parsed = parseAskRequest(
      {
        architecture: 'memory',
        question: '  What is DNA?  ',
        history: [turn('Hi')],
      },
      IDS,
    );
    expect(parsed).toEqual({
      ok: true,
      value: {
        architecture: 'memory',
        question: 'What is DNA?',
        history: [{ role: 'user', content: 'Hi' }],
      },
    });
  });

  it('treats a null or empty history as none', () => {
    for (const history of [null, []]) {
      const parsed = parseAskRequest(
        { architecture: 'simple', question: 'q', history },
        IDS,
      );
      expect(parsed.ok && parsed.value.history).toBeNull();
    }
  });

  it.each([
    ['a non-object body', 'not an object'],
    ['an array body', []],
    ['an extra field', { architecture: 'simple', question: 'q', k: 4 }],
    ['a missing question', { architecture: 'simple' }],
    ['a non-string architecture', { architecture: 3, question: 'q' }],
  ])('refuses %s as bad_request', (_label, body) => {
    expect(parseAskRequest(body, IDS)).toEqual({
      ok: false,
      code: 'bad_request',
    });
  });

  it('refuses an id outside the catalog as unknown_architecture', () => {
    expect(
      parseAskRequest({ architecture: 'naive', question: 'q' }, IDS),
    ).toEqual({
      ok: false,
      code: 'unknown_architecture',
    });
  });

  it('refuses a blank question as question_empty', () => {
    expect(
      parseAskRequest({ architecture: 'simple', question: ' \n ' }, IDS),
    ).toEqual({ ok: false, code: 'question_empty' });
  });

  it('counts code points, as the Space does, for question_too_long', () => {
    const emoji = '\u{1F680}';
    expect(
      parseAskRequest(
        { architecture: 'simple', question: emoji.repeat(500) },
        IDS,
      ).ok,
    ).toBe(true);
    expect(
      parseAskRequest(
        { architecture: 'simple', question: 'a'.repeat(501) },
        IDS,
      ),
    ).toEqual({ ok: false, code: 'question_too_long' });
  });

  it.each([
    ['seven turns', Array.from({ length: 7 }, () => turn('x'))],
    ['a bad role', [turn('x', 'system')]],
    ['a blank turn', [turn('   ')]],
    ['a turn over 600 characters', [turn('a'.repeat(601))]],
    ['an extra key', [{ role: 'user', content: 'x', name: 'n' }]],
    ['a non-list history', 'hello'],
  ])('refuses %s as bad_history', (_label, history) => {
    expect(
      parseAskRequest({ architecture: 'memory', question: 'q', history }, IDS),
    ).toEqual({ ok: false, code: 'bad_history' });
  });
});

describe('parseJobRequest', () => {
  it('accepts a well-formed id', () => {
    expect(parseJobRequest({ job_id: JOB_ID })).toEqual({
      ok: true,
      jobId: JOB_ID,
    });
  });

  it.each([
    ['a path', '../architectures'],
    ['a short id', 'abc'],
    ['padding', `${JOB_ID.slice(0, 21)}=`],
  ])('refuses %s as job_not_found', (_label, jobId) => {
    expect(parseJobRequest({ job_id: jobId })).toEqual({
      ok: false,
      code: 'job_not_found',
    });
  });

  it('refuses a body without exactly a string job_id as bad_request', () => {
    for (const body of [null, {}, { job_id: 4 }, { job_id: JOB_ID, x: 1 }]) {
      expect(parseJobRequest(body)).toEqual({ ok: false, code: 'bad_request' });
    }
  });
});

describe('boundary guards', () => {
  it('accept the contract examples', () => {
    expect(isCatalog(catalogFixture())).toBe(true);
    expect(isJobView(runningJob())).toBe(true);
    expect(isJobView(doneJob())).toBe(true);
    expect(isJobView(failedJob())).toBe(true);
    expect(isApiErrorBody(spaceError('busy', 'Busy.', 5))).toBe(true);
    expect(
      isLocalAnswer({ status: 'local', reason: 'meta', answer: 'Hello.' }),
    ).toBe(true);
  });

  it('accept the route-only codes in the error union', () => {
    for (const code of [
      'rate_limited',
      'not_configured',
      'space_unavailable',
    ]) {
      expect(isApiErrorBody(spaceError(code, 'm', null))).toBe(true);
    }
  });

  it('reject shapes outside the contract', () => {
    expect(isApiErrorBody(spaceError('teapot', 'm', null))).toBe(false);
    expect(isJobView({ ...runningJob(), status: 'queued' })).toBe(false);
    expect(isJobView({ ...runningJob(), status: 'done' })).toBe(false);
    expect(isCatalog({ ...catalogFixture(), architectures: [] })).toBe(false);
  });
});
