import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Answer } from '@/components/site/rag-lab/Answer';
import { doneJob } from '@/lib/rag-lab/__tests__/fixtures';
import type { AnswerRecord } from '@/lib/rag-lab/schema';

function record(answer: string): AnswerRecord {
  const job = doneJob();
  if (job.status !== 'done') throw new Error('fixture is not done');
  return { ...job.record, answer };
}

describe('Answer', () => {
  it('renders every citation shape as the same chip', () => {
    const html = renderToStaticMarkup(
      <Answer
        record={record(
          'A [source: voyager-1] B \u3010source: kepler-space-telescope\u3011 C [ source: cassini\u2011huygens ]',
        )}
        architecture={undefined}
      />,
    );
    const chips = [...html.matchAll(/source: <\/span>([^<]+)<\/span>/g)].map(
      (match) => match[1],
    );
    expect(chips).toEqual([
      'voyager-1',
      'kepler-space-telescope',
      'cassini-huygens',
    ]);
    expect(html).not.toContain('[source');
    expect(html).not.toContain('\u3010');
  });

  it('renders an answer without citations as plain text', () => {
    const html = renderToStaticMarkup(
      <Answer record={record('Just an answer.')} architecture={undefined} />,
    );
    expect(html).toContain('Just an answer.');
    expect(html).not.toContain('sr-only');
  });
});
