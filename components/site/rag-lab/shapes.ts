import type { ElkFlowProps } from '@/components/site/ElkFlow';

// Module-level constants: ElkFlow lays out again whenever its props object changes identity.
const SIMPLE: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'r', label: 'Retrieve top 4' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'r' },
    { source: 'r', target: 'g' },
  ],
};

const MEMORY: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question\n+ earlier turns' },
    { id: 'c', label: 'Condense into\none query' },
    { id: 'r', label: 'Retrieve top 4' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'c' },
    { source: 'c', target: 'r' },
    { source: 'r', target: 'g' },
  ],
};

const HYDE: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'd', label: 'Draft an answer' },
    { id: 'r', label: 'Retrieve with\nthe draft' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'd' },
    { source: 'd', target: 'r' },
    { source: 'r', target: 'g' },
  ],
};

const BRANCHED: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'p', label: 'Route to domains' },
    { id: 'a', label: 'Domain A' },
    { id: 'b', label: 'Domain B' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'p' },
    { source: 'p', target: 'a' },
    { source: 'p', target: 'b', dashed: true },
    { source: 'a', target: 'g' },
    { source: 'b', target: 'g', dashed: true },
  ],
};

const ADAPTIVE: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'j', label: 'Simple or complex?' },
    { id: 'o', label: 'One search' },
    { id: 's', label: 'Sub queries' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'j' },
    { source: 'j', target: 'o', label: 'simple' },
    { source: 'j', target: 's', label: 'complex' },
    { source: 'o', target: 'g' },
    { source: 's', target: 'g' },
  ],
};

const CRAG: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'r', label: 'Retrieve top 4' },
    { id: 'd', label: 'Grade each chunk' },
    { id: 'w', label: 'Rewrite and\nreplace failing' },
    { id: 'g', label: 'Answer' },
  ],
  edges: [
    { source: 'q', target: 'r' },
    { source: 'r', target: 'd' },
    { source: 'd', target: 'g', label: 'enough pass' },
    { source: 'd', target: 'w', label: 'too few', dashed: true },
    { source: 'w', target: 'g', dashed: true },
  ],
};

const SELF: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'a', label: 'Retrieve\nand answer' },
    { id: 'c', label: 'Critique\nthe answer' },
    { id: 'b', label: 'Retry with\na new query' },
    { id: 'g', label: 'Final answer' },
  ],
  edges: [
    { source: 'q', target: 'a' },
    { source: 'a', target: 'c' },
    { source: 'c', target: 'g', label: 'pass' },
    { source: 'c', target: 'b', label: 'fail', dashed: true },
    { source: 'b', target: 'g', dashed: true },
  ],
};

const AGENTIC: ElkFlowProps = {
  nodes: [
    { id: 'q', label: 'Question' },
    { id: 'm', label: 'Model picks\na tool' },
    { id: 't', label: 'Vector, lexical\nor lookup' },
    { id: 'g', label: 'Answer from\nkept chunks' },
  ],
  edges: [
    { source: 'q', target: 'm' },
    { source: 'm', target: 't', label: 'search, observe', bi: true },
    { source: 'm', target: 'g', label: 'enough' },
  ],
};

export const SHAPES: Record<string, ElkFlowProps> = {
  simple: SIMPLE,
  memory: MEMORY,
  hyde: HYDE,
  branched: BRANCHED,
  adaptive: ADAPTIVE,
  crag: CRAG,
  self: SELF,
  agentic: AGENTIC,
};
