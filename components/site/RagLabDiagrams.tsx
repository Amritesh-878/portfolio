'use client';

import { ElkFlow, type ElkFlowProps } from '@/components/site/ElkFlow';

const BASE_LABEL = [
  'Shared base, identical for all eight',
  '90 articles in 3 domains, chunked 1,500 with 150 overlap',
  'all-MiniLM-L6-v2 embeddings, cosine, one Chroma collection',
  'k = 4 chunks, tagged with their source',
  'gpt-oss-120b on Groq, temperature 0, one system prompt',
].join('\n');

const QUESTION_FLOW: ElkFlowProps = {
  direction: 'DOWN',
  groups: [
    { id: 'Arch', label: 'Differs per architecture' },
    {
      id: 'Base',
      label: BASE_LABEL,
    },
  ],
  nodes: [
    { id: 'Q', label: 'Your question' },
    {
      id: 'Mech',
      label: 'What this architecture\nchanges',
      parent: 'Arch',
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
