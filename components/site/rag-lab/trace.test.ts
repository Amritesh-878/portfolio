import { describe, expect, it } from 'vitest';

import {
  formatScore,
  scoreLabel,
  timingLine,
  traceView,
  usageLine,
} from '@/components/site/rag-lab/trace';
import { doneJob } from '@/lib/rag-lab/__tests__/fixtures';
import type { AnswerRecord } from '@/lib/rag-lab/schema';

function record(
  architecture: string,
  extras: Record<string, unknown>,
): AnswerRecord {
  const job = doneJob();
  if (job.status !== 'done') throw new Error('fixture is not done');
  return { ...job.record, architecture, extras };
}

function items(architecture: string, extras: Record<string, unknown>) {
  return Object.fromEntries(
    traceView(record(architecture, extras)).items.map((item) => [
      item.label,
      item.value,
    ]),
  );
}

describe('numbers of this one answer', () => {
  it('formats a score to three places', () => {
    expect(formatScore(0.71234)).toBe('0.712');
  });

  it('calls agentic scores scores, since lexical search is not a similarity', () => {
    expect(scoreLabel('agentic')).toBe('score');
    expect(scoreLabel('crag')).toBe('similarity');
  });

  it('counts calls and tokens with plurals', () => {
    expect(usageLine(record('agentic', {}))).toBe(
      '5 model calls, 5,100 prompt tokens, 640 completion tokens',
    );
  });

  it('gives the timings in seconds', () => {
    expect(timingLine(record('agentic', {}))).toBe(
      'retrieval 0.4 s, generation 30.1 s, total 30.5 s',
    );
  });
});

describe('traceView', () => {
  it('shows nothing extra for simple', () => {
    expect(traceView(record('simple', { finish_reasons: ['stop'] }))).toEqual({
      items: [],
      steps: [],
    });
  });

  it('shows the condensed query, or that condensing was skipped', () => {
    expect(
      items('memory', {
        condensed_query: 'Kepler planet types',
        condensation_ran: true,
      }),
    ).toEqual({ 'Searched with': 'Kepler planet types' });
    expect(
      items('memory', { condensed_query: 'q', condensation_ran: false })[
        'Condensing'
      ],
    ).toContain('skipped');
  });

  it('shows the hyde draft that was searched with', () => {
    expect(items('hyde', { hypothetical: 'A draft.' })).toEqual({
      'Searched with this draft': 'A draft.',
    });
  });

  it('shows the branched route and chunk spread', () => {
    expect(
      items('branched', {
        route: ['space', 'biology'],
        route_fallback: false,
        chunks_by_domain: { space: 3, biology: 1 },
      }),
    ).toEqual({
      'Routed to': 'space, biology',
      'Chunks by domain': 'space 3, biology 1',
    });
  });

  it('shows the adaptive strategy and its sub queries', () => {
    const view = traceView(
      record('adaptive', {
        assessment: 'complex',
        strategy: 'decomposed',
        strategy_fallback: false,
        allocation: [
          { sub_query: 'first part', chunk_ids: ['a#1', 'a#2'] },
          { sub_query: 'second part', chunk_ids: ['b#1'] },
        ],
      }),
    );
    expect(view.items).toContainEqual({
      label: 'Strategy',
      value: 'split into sub queries',
    });
    expect(view.steps).toEqual([
      { heading: '"first part"', details: ['a#1', 'a#2'] },
      { heading: '"second part"', details: ['b#1'] },
    ]);
  });

  it("shows crag's relevant share against its threshold, and the correction", () => {
    const view = traceView(
      record('crag', {
        grades: { 'a#1': true, 'a#2': false, 'a#3': true, 'a#4': false },
        grade_parsed: true,
        relevant_share: 0.5,
        relevance_threshold: 0.75,
        correction_fired: true,
        rewrite_query: 'better query',
        replacement_sources: { 'c#9': 'rewrite' },
      }),
    );
    const byLabel = Object.fromEntries(
      view.items.map((item) => [item.label, item.value]),
    );
    expect(byLabel['Relevant share']).toBe('2 of 4 chunks, 0.50, needs 0.75');
    expect(byLabel['Correction']).toBe(
      'ran, and searched again with "better query"',
    );
    expect(byLabel['Replacements']).toBe('c#9 (rewrite)');
    expect(view.steps[1]).toEqual({
      heading: 'a#2',
      details: ['graded not relevant'],
    });
  });

  it('says when the crag grader reply could not be parsed', () => {
    expect(
      items('crag', { grade_parsed: false, unparsed_grade_as: 'irrelevant' })[
        'Grades'
      ],
    ).toContain('irrelevant');
  });

  it('shows the self critique and the retry query', () => {
    const view = traceView(
      record('self', {
        critique: ['fail', 'not_critiqued'],
        critique_grounded: true,
        critique_sufficient: false,
        retry_fired: true,
        retry_query: 'q more',
        retry_query_source: 'critique',
        retry_same_chunks: false,
        round_queries: ['q', 'q more'],
        round_chunk_ids: [['a#1'], ['b#1']],
      }),
    );
    expect(view.items).toEqual([
      {
        label: 'Critique of the first answer',
        value: 'fail (grounded, not sufficient)',
      },
      { label: 'Retry', value: '"q more", built from the critique' },
    ]);
    expect(view.steps).toHaveLength(2);
  });

  it('shows each agentic turn with its chunks and similarity', () => {
    const view = traceView(
      record('agentic', {
        trace: [
          {
            turn: 1,
            action: 'vector_search',
            argument: 'golden record',
            status: 'found',
            chunks: [{ chunk_id: 'v#3', doc_id: 'v', score: 0.7123 }],
          },
          { turn: 2, action: 'stop', argument: null, status: null, chunks: [] },
        ],
        turns: 2,
        stopped_by: 'controller',
        selected: [{ chunk_id: 'v#3', tool: 'vector_search', turn: 1 }],
        top_up_chunks: 0,
      }),
    );
    expect(view.items[0]).toEqual({
      label: 'Turns',
      value: '2, stopped by the model, which decided it had enough',
    });
    expect(view.steps[0]).toEqual({
      heading: 'Turn 1: vector_search "golden record"',
      details: ['v#3  0.712'],
    });
    expect(view.steps[1]).toEqual({ heading: 'Turn 2: stop', details: [] });
  });

  it('skips fields of the wrong shape instead of throwing', () => {
    expect(
      traceView(
        record('crag', { grades: 'nope', relevant_share: 'x', allocation: 3 }),
      ),
    ).toEqual({ items: [], steps: [] });
  });
});
