'use client';

import { ElkFlow, type ElkFlowProps } from '@/components/site/ElkFlow';

const QUESTION_FLOW: ElkFlowProps = {
  direction: 'DOWN',
  groups: [
    { id: 'Arch', label: 'Differs per architecture' },
    { id: 'Base', label: 'Shared base, identical for all eight' },
  ],
  nodes: [
    { id: 'Q', label: 'Your question' },
    { id: 'Mech', label: "The architecture's\none mechanism", parent: 'Arch' },
    {
      id: 'Fixed',
      label:
        'Same corpus and chunking\nSame embeddings and store\nSame model, same prompt',
      parent: 'Base',
    },
    {
      id: 'Index',
      label: 'Search one index\n90 articles, k = 4',
      parent: 'Base',
    },
    {
      id: 'Gen',
      label: 'One model, one prompt\nwrites the answer',
      parent: 'Base',
    },
    { id: 'Ans', label: 'Answer, chunks\nand trace' },
  ],
  edges: [
    { source: 'Q', target: 'Mech' },
    { source: 'Mech', target: 'Index' },
    { source: 'Index', target: 'Gen' },
    { source: 'Gen', target: 'Ans' },
    { source: 'Mech', target: 'Gen', label: 'capped calls', dashed: true },
  ],
};

const RUN_FLOW: ElkFlowProps = {
  direction: 'DOWN',
  nodes: [
    { id: 'Set', label: 'Frozen set\n120 questions' },
    { id: 'Run', label: 'Each architecture\nanswers them all' },
    { id: 'Check', label: 'Digests and\nprovenance checked' },
    { id: 'Blind', label: 'Architecture\nname removed' },
    { id: 'Judge', label: 'One pooled\nLLM judging pass' },
  ],
  edges: [
    { source: 'Set', target: 'Run' },
    { source: 'Run', target: 'Check' },
    { source: 'Check', target: 'Blind' },
    { source: 'Blind', target: 'Judge' },
  ],
};

export function RagLabQuestionFlow() {
  return <ElkFlow {...QUESTION_FLOW} />;
}

export function RagLabRunFlow() {
  return <ElkFlow {...RUN_FLOW} />;
}
