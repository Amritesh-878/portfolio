import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { INJECTION_REPLY } from '@/components/site/rag-lab/copy';
import { LaneCard } from '@/components/site/rag-lab/LaneCard';
import { RagLabDemo } from '@/components/site/rag-lab/RagLabDemo';
import type { AskOutcome } from '@/components/site/rag-lab/run';
import type { Lane } from '@/components/site/rag-lab/session';
import { catalogFixture, doneJob } from '@/lib/rag-lab/__tests__/fixtures';

const AGENTIC = {
  ...catalogFixture().architectures[7],
  name: 'Agentic',
  typical_s: 24,
  slow_s: 67,
};

function render(lane: Lane, now = 0): string {
  return renderToStaticMarkup(
    <LaneCard
      lane={lane}
      architecture={AGENTIC}
      now={now}
      label={null}
      busy={false}
      onAsk={vi.fn()}
    />,
  );
}

function finished(outcome: AskOutcome): Lane {
  return { architecture: 'agentic', state: { phase: 'finished', outcome } };
}

describe('LaneCard', () => {
  it('names the architecture and the elapsed seconds while thinking', () => {
    const html = render(
      { architecture: 'agentic', state: { phase: 'thinking', startedAt: 0 } },
      30_000,
    );
    expect(html).toContain('Agentic');
    expect(html).toContain('Longer than its usual 24 s');
    expect(html).toContain('30 s');
  });

  it('shows the answer, each chunk score and the trace label', () => {
    const job = doneJob();
    if (job.status !== 'done') throw new Error('fixture is not done');
    const html = render(finished({ kind: 'done', record: job.record }));
    expect(html).toContain('A golden record. <span');
    expect(html).toContain('source: </span>voyager-1</span>');
    expect(html).toContain('score 0.710');
    expect(html).toContain('retrieval trace · Agentic · 1 chunk<');
    expect(html).toContain('trace of this answer');
    expect(html).toContain('None of it is a study result or a benchmark.');
    expect(html).toContain('5 model calls');
  });

  it('offers a retry button for busy but not for the daily cap', () => {
    expect(render(finished({ kind: 'busy' }))).toContain('ask again</button>');
    expect(
      render(finished({ kind: 'daily_cap', retryAfterS: 100 })),
    ).not.toContain('ask again');
  });

  it('answers an injection attempt in the demo voice', () => {
    const html = render(
      finished({ kind: 'local', reason: 'injection', answer: 'twin quip' }),
    );
    expect(html).not.toContain('twin quip');
    expect(html).toContain(INJECTION_REPLY.slice(0, 40));
  });

  it('puts the chunks and the trace in one disclosure', () => {
    const job = doneJob();
    if (job.status !== 'done') throw new Error('fixture is not done');
    const html = render(finished({ kind: 'done', record: job.record }));
    expect(html.match(/<summary/g)).toHaveLength(2);
    expect(html).toContain('raw trace fields');
    expect(html).toContain('>1. </span>');
  });

  it('names the architecture above a compare lane only', () => {
    const lane: Lane = { architecture: 'agentic', state: { phase: 'queued' } };
    const labelled = renderToStaticMarkup(
      <LaneCard
        lane={lane}
        architecture={AGENTIC}
        now={0}
        label="asked second"
        busy={false}
        onAsk={vi.fn()}
      />,
    );
    expect(labelled).toContain('asked second');
    expect(render(lane)).not.toContain('text-fd-primary');
  });

  it('explains a queued second lane', () => {
    expect(
      render({ architecture: 'agentic', state: { phase: 'queued' } }),
    ).toContain('one question at a time');
  });
});

describe('RagLabDemo', () => {
  it('paints a loading line before the catalog arrives', () => {
    expect(renderToStaticMarkup(<RagLabDemo />)).toContain(
      'Loading the architectures.',
    );
  });
});
