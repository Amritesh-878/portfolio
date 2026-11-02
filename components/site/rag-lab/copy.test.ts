import { describe, expect, it } from 'vitest';

import {
  INJECTION_REPLY,
  describeOutcome,
  formatWait,
  localNote,
  waitingLine,
} from '@/components/site/rag-lab/copy';
import type { AskOutcome } from '@/components/site/rag-lab/run';
import { catalogFixture } from '@/lib/rag-lab/__tests__/fixtures';
import type { Architecture } from '@/lib/rag-lab/schema';

function architecture(
  name: string,
  typical: number,
  slow: number,
): Architecture {
  return {
    ...catalogFixture().architectures[0],
    name,
    typical_s: typical,
    slow_s: slow,
  };
}

const HYDE = architecture('HyDE', 9, 44);
const SIMPLE = architecture('Simple', 9, 11);

const OUTCOMES: AskOutcome[] = [
  { kind: 'busy' },
  { kind: 'failed', code: 'upstream_busy' },
  { kind: 'failed', code: 'internal_error' },
  { kind: 'rate_limited', retryAfterS: 40 },
  { kind: 'daily_cap', retryAfterS: 41230 },
  { kind: 'daily_cap', retryAfterS: null },
  { kind: 'visitor_limit', retryAfterS: 3600 },
  { kind: 'lost', code: 'job_not_found' },
  { kind: 'lost', code: 'job_expired' },
  { kind: 'unavailable', code: 'not_ready', retryAfterS: 10 },
  { kind: 'unavailable', code: 'store_mismatch', retryAfterS: null },
  { kind: 'unavailable', code: 'not_configured', retryAfterS: null },
  { kind: 'unavailable', code: 'space_unavailable', retryAfterS: null },
  { kind: 'gave_up', budgetS: 180 },
  { kind: 'rejected', message: 'The question is empty.' },
];

// Printable ASCII and newlines only, which rules out em and en dashes and curly quotes.
const ASCII = /^[\x20-\x7e\n]*$/;

describe('waitingLine', () => {
  it('warns about a long tail up front when slow_s is far above typical_s', () => {
    expect(waitingLine(HYDE, 2)).toBe(
      'HyDE is working. Its answers usually take about 9 s, though some take 44 s or more.',
    );
  });

  it('gives only the usual wait when the two are close', () => {
    expect(waitingLine(SIMPLE, 2)).toBe(
      'Simple is working. Its answers usually take about 9 s.',
    );
  });

  it('lets slow_s drive the copy once the usual wait has passed', () => {
    expect(waitingLine(HYDE, 12)).toContain('up to 44 s');
  });

  it('keeps reassuring past slow_s instead of counting down', () => {
    const line = waitingLine(HYDE, 60);
    expect(line).toContain('still working');
    expect(line).not.toMatch(/left|remaining/);
  });
});

describe('describeOutcome', () => {
  it.each(OUTCOMES)('gives %o a title and a body in ASCII', (outcome) => {
    const copy = describeOutcome(outcome, 'Agentic');
    expect(copy.title.length).toBeGreaterThan(0);
    expect(copy.body.length).toBeGreaterThan(0);
    expect(copy.title + copy.body).toMatch(ASCII);
  });

  it('tells a busy visitor that a retry is a new question', () => {
    expect(describeOutcome({ kind: 'busy' }, 'Simple').body).toContain(
      'counts as a new question',
    );
  });

  it('never words the daily cap as a guarantee', () => {
    const { body } = describeOutcome(
      { kind: 'daily_cap', retryAfterS: 41230 },
      'Simple',
    );
    expect(body).toContain('in about 11 hours, possibly sooner');
  });

  it('says a lost answer is not the question at fault', () => {
    expect(
      describeOutcome({ kind: 'lost', code: 'job_not_found' }, 'Simple').body,
    ).toContain('Nothing is wrong with your question');
  });

  it('gives the rate limit wait', () => {
    expect(
      describeOutcome({ kind: 'rate_limited', retryAfterS: 40 }, 'Simple').body,
    ).toContain('Wait about 40 s, then ask again.');
  });

  it('keeps the injection reply and local notes in ASCII', () => {
    expect(INJECTION_REPLY).toMatch(ASCII);
    expect(localNote('meta')).toMatch(ASCII);
    expect(localNote('injection')).toMatch(ASCII);
  });
});

describe('formatWait', () => {
  it.each([
    [40, '40 s'],
    [600, '10 minutes'],
    [3600, 'an hour'],
    [41230, '11 hours'],
  ])('formats %i s as %s', (seconds, expected) => {
    expect(formatWait(seconds)).toBe(expected);
  });
});
