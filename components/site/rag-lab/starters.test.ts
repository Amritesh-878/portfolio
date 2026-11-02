import { describe, expect, it } from 'vitest';

import { STARTER_IDS, pickStarters } from '@/components/site/rag-lab/starters';
import { catalogFixture } from '@/lib/rag-lab/__tests__/fixtures';
import type { Architecture } from '@/lib/rag-lab/schema';

function architectures(): Architecture[] {
  return catalogFixture().architectures.map((entry) => ({
    ...entry,
    name: `${entry.id} name`,
    samples: [{ question: `A question for ${entry.id}?`, follow_up: null }],
  }));
}

describe('pickStarters', () => {
  it('shows the chosen architectures in their fixed order', () => {
    expect(pickStarters(architectures(), 5).map((s) => s.id)).toEqual([
      ...STARTER_IDS,
    ]);
  });

  it('keeps the first four on phones', () => {
    expect(pickStarters(architectures(), 4).map((s) => s.id)).toEqual([
      'simple',
      'hyde',
      'crag',
      'self',
    ]);
  });

  it('takes the name and question from the catalog', () => {
    expect(pickStarters(architectures(), 1)).toEqual([
      { id: 'simple', name: 'simple name', question: 'A question for simple?' },
    ]);
  });

  it('fills a missing id from the rest in catalog order', () => {
    const catalog = architectures().filter((entry) => entry.id !== 'hyde');
    const rest = catalog
      .map((entry) => entry.id)
      .filter((id) => !(STARTER_IDS as readonly string[]).includes(id));
    expect(pickStarters(catalog, 5).map((s) => s.id)).toEqual([
      'simple',
      'crag',
      'self',
      'agentic',
      rest[0],
    ]);
  });

  it('skips an architecture with no samples', () => {
    const catalog = architectures().map((entry) =>
      entry.id === 'crag' ? { ...entry, samples: [] } : entry,
    );
    expect(pickStarters(catalog, 5).map((s) => s.id)).not.toContain('crag');
    expect(pickStarters(catalog, 5)).toHaveLength(5);
  });

  it('returns what exists when the catalog is short', () => {
    const catalog = architectures().filter((entry) => entry.id === 'self');
    expect(pickStarters(catalog, 5).map((s) => s.id)).toEqual(['self']);
    expect(pickStarters([], 5)).toEqual([]);
  });
});
