import type { Catalog, JobView } from '@/lib/rag-lab/schema';

export const SPACE_URL = 'http://space.test';
export const SPACE_TOKEN = 'test-token';
export const JOB_ID = 'kQ3v9aZr0bX1yT5mN7pL2w';

const IDS = [
  'simple',
  'memory',
  'hyde',
  'branched',
  'adaptive',
  'crag',
  'self',
  'agentic',
] as const;

export function catalogFixture(): Catalog {
  return {
    corpus_line:
      '90 Wikipedia articles: space exploration, human biology, machine learning',
    meta_answers: {
      what_is_this: 'A live demo of eight architectures.',
      what_can_you_do: 'Pick an architecture and ask.',
      which_should_i_pick: 'Start with Simple.',
      what_do_you_know: 'Only 90 Wikipedia articles.',
      greeting: 'Hello. Pick an architecture.',
    },
    architectures: IDS.map((id) => ({
      id,
      name: id,
      description: `${id} description`,
      trace_line: `${id} trace line`,
      max_calls: 2,
      typical_s: 9,
      slow_s: 11,
      samples: [
        { question: 'What is the Kepler space telescope?', follow_up: null },
      ],
    })),
  };
}

export function runningJob(): JobView {
  return {
    job_id: JOB_ID,
    status: 'running',
    architecture: 'agentic',
    limits: { visitor_calls_left: 16, day_calls_left: 82 },
    poll_after_s: 2,
  };
}

export function doneJob(): JobView {
  return {
    job_id: JOB_ID,
    status: 'done',
    architecture: 'agentic',
    limits: { visitor_calls_left: 19, day_calls_left: 85 },
    record: {
      schema_version: 1,
      architecture: 'agentic',
      question: 'What did Voyager 1 carry?',
      answer: 'A golden record. [source: voyager-1]',
      contexts: [
        {
          doc_id: 'voyager-1',
          chunk_id: 'voyager-1#3',
          score: 0.71,
          text: 'Voyager 1 carries a golden record.',
        },
      ],
      timings_ms: { retrieval: 412, generation: 30120, total: 30532 },
      usage: { llm_calls: 5, prompt_tokens: 5100, completion_tokens: 640 },
      extras: { trace: [], tool_sequence: [], finish_reasons: ['stop'] },
    },
  };
}

export function failedJob(): JobView {
  return {
    job_id: JOB_ID,
    status: 'failed',
    architecture: 'agentic',
    limits: { visitor_calls_left: 22, day_calls_left: 88 },
    error: {
      code: 'upstream_busy',
      message: 'The model service is busy. Please try again in a minute.',
      retry_after_s: 30,
    },
  };
}

export function spaceError(
  code: string,
  message: string,
  retryAfterS: number | null,
): { error: { code: string; message: string; retry_after_s: number | null } } {
  return { error: { code, message, retry_after_s: retryAfterS } };
}

export function spaceJson(body: unknown, status: number): Response {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  return new Response(JSON.stringify(body), { status, headers });
}
