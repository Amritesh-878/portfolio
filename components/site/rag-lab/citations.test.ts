import { describe, expect, it } from 'vitest';

import {
  displayDocId,
  splitCitations,
} from '@/components/site/rag-lab/citations';

describe('splitCitations', () => {
  it('reads an ASCII bracketed citation', () => {
    expect(splitCitations('It flew past Jupiter [source: voyager-1].')).toEqual(
      [
        { kind: 'text', text: 'It flew past Jupiter ' },
        { kind: 'citation', id: 'voyager-1' },
        { kind: 'text', text: '.' },
      ],
    );
  });

  it('reads a citation in fullwidth lenticular brackets', () => {
    expect(
      splitCitations(
        'It hunted exoplanets \u3010source: kepler-space-telescope\u3011',
      ),
    ).toEqual([
      { kind: 'text', text: 'It hunted exoplanets ' },
      { kind: 'citation', id: 'kepler-space-telescope' },
    ]);
  });

  it('reads a spaced citation and shows its id with an ASCII hyphen', () => {
    expect(
      splitCitations('Saturn [ source: cassini\u2011huygens ] ok'),
    ).toEqual([
      { kind: 'text', text: 'Saturn ' },
      { kind: 'citation', id: 'cassini-huygens' },
      { kind: 'text', text: ' ok' },
    ]);
  });

  it('leaves an answer without citations as one untouched part', () => {
    const answer = 'No sources here [not a citation] and \u2011 kept.';
    expect(splitCitations(answer)).toEqual([{ kind: 'text', text: answer }]);
  });

  it('returns nothing for an empty answer', () => {
    expect(splitCitations('')).toEqual([]);
  });

  it('splits adjacent citations into separate chips', () => {
    expect(
      splitCitations(
        'Both [source: voyager-1][source: voyager-2] [Source: pioneer-10]',
      ),
    ).toEqual([
      { kind: 'text', text: 'Both ' },
      { kind: 'citation', id: 'voyager-1' },
      { kind: 'citation', id: 'voyager-2' },
      { kind: 'text', text: ' ' },
      { kind: 'citation', id: 'pioneer-10' },
    ]);
  });

  it('keeps the text between citations byte for byte', () => {
    const answer = 'A\n\n  b [source: x]\tc\u2011d';
    const text = splitCitations(answer)
      .map((part) =>
        part.kind === 'text' ? part.text : `[source: ${part.id}]`,
      )
      .join('');
    expect(text).toBe(answer);
  });
});

describe('displayDocId', () => {
  it('maps hyphen look-alikes to an ASCII hyphen', () => {
    expect(
      displayDocId('a\u2010b\u2011c\u2012d\u2013e\u2212f\uFE63g\uFF0Dh'),
    ).toBe('a-b-c-d-e-f-g-h');
  });

  it('leaves a plain id alone', () => {
    expect(displayDocId('voyager-1')).toBe('voyager-1');
  });
});
