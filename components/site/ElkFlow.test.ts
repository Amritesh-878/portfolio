import { describe, expect, it } from 'vitest';

import { diagramKey, type ElkFlowProps } from '@/components/site/ElkFlow';
import { SHAPES } from '@/components/site/rag-lab/shapes';

const SHAPE = SHAPES.agentic;

describe('diagramKey', () => {
  it('is stable across the spreads a re-render makes', () => {
    expect(diagramKey({ ...SHAPE })).toBe(diagramKey({ ...SHAPE }));
  });

  it('changes when the diagram content changes', () => {
    const moved: ElkFlowProps = {
      ...SHAPE,
      nodes: [...SHAPE.nodes, { id: 'extra', label: 'Extra' }],
    };
    expect(diagramKey(moved)).not.toBe(diagramKey(SHAPE));
  });
});
