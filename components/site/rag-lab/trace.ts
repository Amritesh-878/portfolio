import type { AnswerRecord } from '@/lib/rag-lab/schema';

export interface TraceItem {
  label: string;
  value: string;
}

export interface TraceStep {
  heading: string;
  details: string[];
}

export interface TraceView {
  items: TraceItem[];
  steps: TraceStep[];
}

type Extras = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(extras: Extras, key: string): string | null {
  const value = extras[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function flag(extras: Extras, key: string): boolean | null {
  const value = extras[key];
  return typeof value === 'boolean' ? value : null;
}

function count(extras: Extras, key: string): number | null {
  const value = extras[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function texts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function quoted(value: string): string {
  return `"${value}"`;
}

function plural(n: number, word: string): string {
  return `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
}

// Agentic keeps each tool's own score, and lexical search scales BM25 to its best hit, so only there is it not a similarity.
export function scoreLabel(architecture: string): string {
  return architecture === 'agentic' ? 'score' : 'similarity';
}

export function formatScore(score: number): string {
  return score.toFixed(3);
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function usageLine(record: AnswerRecord): string {
  const { llm_calls, prompt_tokens, completion_tokens } = record.usage;
  return `${plural(llm_calls, 'model call')}, ${plural(prompt_tokens, 'prompt token')}, ${plural(completion_tokens, 'completion token')}`;
}

export function timingLine(record: AnswerRecord): string {
  const { retrieval, generation, total } = record.timings_ms;
  return `retrieval ${formatSeconds(retrieval)}, generation ${formatSeconds(generation)}, total ${formatSeconds(total)}`;
}

function memoryTrace(extras: Extras): TraceView {
  const query = text(extras, 'condensed_query');
  if (flag(extras, 'condensation_ran') === true && query !== null) {
    return { items: [{ label: 'Searched with', value: query }], steps: [] };
  }
  return {
    items: [
      {
        label: 'Condensing',
        value:
          'skipped: no earlier turn, so the question was searched as asked',
      },
    ],
    steps: [],
  };
}

function hydeTrace(extras: Extras): TraceView {
  const draft = text(extras, 'hypothetical');
  return {
    items: draft ? [{ label: 'Searched with this draft', value: draft }] : [],
    steps: [],
  };
}

function branchedTrace(extras: Extras): TraceView {
  const items: TraceItem[] = [];
  const route = texts(extras.route);
  if (route.length > 0) {
    const fellBack = flag(extras, 'route_fallback') === true;
    items.push({
      label: 'Routed to',
      value: `${route.join(', ')}${fellBack ? ' (the router fell back to every domain)' : ''}`,
    });
  }
  const byDomain = extras.chunks_by_domain;
  if (isRecord(byDomain)) {
    const parts = Object.entries(byDomain)
      .filter(
        (entry): entry is [string, number] => typeof entry[1] === 'number',
      )
      .map(([domain, n]) => `${domain} ${n}`);
    if (parts.length > 0) {
      items.push({ label: 'Chunks by domain', value: parts.join(', ') });
    }
  }
  return { items, steps: [] };
}

function adaptiveTrace(extras: Extras): TraceView {
  const items: TraceItem[] = [];
  const assessment = text(extras, 'assessment');
  if (assessment) items.push({ label: 'Assessment reply', value: assessment });
  const strategy = text(extras, 'strategy');
  if (strategy) {
    const name =
      strategy === 'decomposed'
        ? 'split into sub queries'
        : strategy === 'single_shot'
          ? 'one search'
          : strategy;
    const fellBack = flag(extras, 'strategy_fallback') === true;
    items.push({
      label: 'Strategy',
      value: `${name}${fellBack ? ' (fallback, the assessment was unclear)' : ''}`,
    });
  }
  const steps = records(extras.allocation).flatMap((entry) => {
    const query = typeof entry.sub_query === 'string' ? entry.sub_query : null;
    if (query === null) return [];
    return [{ heading: quoted(query), details: texts(entry.chunk_ids) }];
  });
  return { items, steps };
}

function cragTrace(extras: Extras): TraceView {
  const items: TraceItem[] = [];
  const grades = isRecord(extras.grades) ? extras.grades : {};
  const graded = Object.entries(grades).filter(
    (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
  );
  const share = count(extras, 'relevant_share');
  const threshold = count(extras, 'relevance_threshold');
  if (share !== null) {
    const relevant = graded.filter(([, ok]) => ok).length;
    const of =
      graded.length > 0 ? `${relevant} of ${graded.length} chunks, ` : '';
    const bar = threshold !== null ? `, needs ${threshold.toFixed(2)}` : '';
    items.push({
      label: 'Relevant share',
      value: `${of}${share.toFixed(2)}${bar}`,
    });
  }
  if (flag(extras, 'grade_parsed') === false) {
    const as = text(extras, 'unparsed_grade_as') ?? 'irrelevant';
    items.push({
      label: 'Grades',
      value: `the grader's reply could not be parsed, so every chunk counted as ${as}`,
    });
  }
  const fired = flag(extras, 'correction_fired');
  if (fired !== null) {
    const query = text(extras, 'rewrite_query');
    items.push({
      label: 'Correction',
      value: fired
        ? `ran, and searched again with ${query ? quoted(query) : 'a rewritten query'}`
        : 'not needed',
    });
  }
  const sources = isRecord(extras.replacement_sources)
    ? Object.entries(extras.replacement_sources).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      )
    : [];
  if (sources.length > 0) {
    items.push({
      label: 'Replacements',
      value: sources
        .map(([chunk, source]) => `${chunk} (${source})`)
        .join(', '),
    });
  }
  const steps = graded.map(([chunk, ok]) => ({
    heading: chunk,
    details: [ok ? 'graded relevant' : 'graded not relevant'],
  }));
  return { items, steps };
}

function selfTrace(extras: Extras): TraceView {
  const items: TraceItem[] = [];
  const verdict = texts(extras.critique)[0];
  if (verdict) {
    const grounded = flag(extras, 'critique_grounded');
    const sufficient = flag(extras, 'critique_sufficient');
    const parts: string[] = [];
    if (grounded !== null) parts.push(grounded ? 'grounded' : 'not grounded');
    if (sufficient !== null) {
      parts.push(sufficient ? 'sufficient' : 'not sufficient');
    }
    items.push({
      label: 'Critique of the first answer',
      value: parts.length > 0 ? `${verdict} (${parts.join(', ')})` : verdict,
    });
  }
  const fired = flag(extras, 'retry_fired');
  if (fired !== null) {
    const query = text(extras, 'retry_query');
    const source = text(extras, 'retry_query_source');
    items.push({
      label: 'Retry',
      value: fired
        ? `${query ? quoted(query) : 'a new query'}${source ? `, built from the ${source}` : ''}`
        : 'not needed',
    });
  }
  if (flag(extras, 'retry_same_chunks') === true) {
    items.push({
      label: 'Second round',
      value: 'retrieved the same chunks as the first',
    });
  }
  const queries = texts(extras.round_queries);
  const chunkIds = Array.isArray(extras.round_chunk_ids)
    ? extras.round_chunk_ids.map(texts)
    : [];
  const steps = queries.map((query, i) => ({
    heading: `Round ${i + 1}: ${quoted(query)}`,
    details: chunkIds[i] ?? [],
  }));
  return { items, steps };
}

const STOPPED_BY: Record<string, string> = {
  controller: 'the model, which decided it had enough',
  turn_ceiling: 'the turn ceiling',
  call_ceiling: 'the call ceiling',
};

function agenticStep(step: Record<string, unknown>): TraceStep {
  const turn = typeof step.turn === 'number' ? step.turn : null;
  const action = typeof step.action === 'string' ? step.action : 'unknown';
  const argument = typeof step.argument === 'string' ? step.argument : null;
  const status = typeof step.status === 'string' ? step.status : null;
  const details = records(step.chunks).flatMap((chunk) =>
    typeof chunk.chunk_id === 'string' && typeof chunk.score === 'number'
      ? [`${chunk.chunk_id}  ${formatScore(chunk.score)}`]
      : typeof chunk.chunk_id === 'string'
        ? [chunk.chunk_id]
        : [],
  );
  if (status !== null && details.length === 0) details.push(status);
  return {
    heading: `${turn !== null ? `Turn ${turn}: ` : ''}${action}${argument ? ` ${quoted(argument)}` : ''}`,
    details,
  };
}

function agenticTrace(extras: Extras): TraceView {
  const items: TraceItem[] = [];
  const turns = count(extras, 'turns');
  const stoppedBy = text(extras, 'stopped_by');
  if (turns !== null) {
    const why = stoppedBy
      ? `, stopped by ${STOPPED_BY[stoppedBy] ?? stoppedBy}`
      : '';
    items.push({ label: 'Turns', value: `${turns}${why}` });
  }
  const selected = records(extras.selected);
  if (selected.length > 0) {
    const topUp = count(extras, 'top_up_chunks') ?? 0;
    const note = topUp > 0 ? `, ${topUp} topped up from a plain search` : '';
    items.push({
      label: 'Chunks kept',
      value: `${selected.length}${note}`,
    });
  }
  items.push({
    label: 'Scores',
    value:
      "each tool's own: cosine similarity for vector search and lookup, BM25 scaled to the call's best hit for lexical search",
  });
  return { items, steps: records(extras.trace).map(agenticStep) };
}

const TRACES: Record<string, (extras: Extras) => TraceView> = {
  memory: memoryTrace,
  hyde: hydeTrace,
  branched: branchedTrace,
  adaptive: adaptiveTrace,
  crag: cragTrace,
  self: selfTrace,
  agentic: agenticTrace,
};

// Extras are per-architecture and untyped in the contract, so every field is read defensively and a missing one is skipped.
export function traceView(record: AnswerRecord): TraceView {
  const build = TRACES[record.architecture];
  return build ? build(record.extras) : { items: [], steps: [] };
}
