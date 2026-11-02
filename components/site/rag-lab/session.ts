import type { AskOutcome } from '@/components/site/rag-lab/run';
import {
  type Architecture,
  type HistoryTurn,
  MAX_HISTORY_TURNS,
  MAX_TURN_CHARS,
} from '@/lib/rag-lab/schema';

export type LaneState =
  | { phase: 'queued' }
  | { phase: 'thinking'; startedAt: number }
  | { phase: 'finished'; outcome: AskOutcome }
  | { phase: 'skipped' };

export interface Lane {
  architecture: string;
  state: LaneState;
}

export interface Turn {
  id: number;
  question: string;
  history: HistoryTurn[] | null;
  lanes: Lane[];
}

export type SessionAction =
  | {
      type: 'ask';
      id: number;
      question: string;
      architectures: string[];
      history: HistoryTurn[] | null;
    }
  | { type: 'start'; turnId: number; lane: number; at: number }
  | { type: 'finish'; turnId: number; lane: number; outcome: AskOutcome }
  | { type: 'skip'; turnId: number; lane: number };

function setLane(
  turns: Turn[],
  turnId: number,
  index: number,
  state: LaneState,
): Turn[] {
  return turns.map((turn) =>
    turn.id === turnId
      ? {
          ...turn,
          lanes: turn.lanes.map((lane, i) =>
            i === index ? { ...lane, state } : lane,
          ),
        }
      : turn,
  );
}

export function sessionReducer(turns: Turn[], action: SessionAction): Turn[] {
  switch (action.type) {
    case 'ask':
      return [
        ...turns,
        {
          id: action.id,
          question: action.question,
          history: action.history,
          lanes: action.architectures.map((architecture) => ({
            architecture,
            state: { phase: 'queued' },
          })),
        },
      ];
    case 'start':
      return setLane(turns, action.turnId, action.lane, {
        phase: 'thinking',
        startedAt: action.at,
      });
    case 'finish':
      // An abort is the page letting go of the ask, not an answer, so the lane keeps its last state.
      if (action.outcome.kind === 'aborted') return turns;
      return setLane(turns, action.turnId, action.lane, {
        phase: 'finished',
        outcome: action.outcome,
      });
    case 'skip':
      return setLane(turns, action.turnId, action.lane, { phase: 'skipped' });
  }
}

export function isThinking(turns: Turn[]): boolean {
  return turns.some((turn) =>
    turn.lanes.some((lane) => lane.state.phase === 'thinking'),
  );
}

// A compare's second ask only spends a call when the first came back with an answer.
export function canContinue(outcome: AskOutcome): boolean {
  return outcome.kind === 'done' || outcome.kind === 'local';
}

export function canRetry(outcome: AskOutcome): boolean {
  switch (outcome.kind) {
    case 'busy':
    case 'failed':
    case 'lost':
    case 'gave_up':
      return true;
    case 'unavailable':
      return (
        outcome.code === 'not_ready' || outcome.code === 'space_unavailable'
      );
    default:
      return false;
  }
}

// The catalog marks a conversational architecture by giving its samples a follow-up; only those get history.
export function takesHistory(architecture: Architecture): boolean {
  return architecture.samples.some((sample) => sample.follow_up !== null);
}

function clip(text: string, limit: number): string {
  const points = Array.from(text.trim());
  return points.length > limit
    ? points.slice(0, limit).join('')
    : points.join('');
}

function doneAnswer(turn: Turn, architecture: string): string | null {
  const [lane, ...rest] = turn.lanes;
  if (rest.length > 0 || lane.architecture !== architecture) return null;
  if (lane.state.phase !== 'finished' || lane.state.outcome.kind !== 'done') {
    return null;
  }
  return lane.state.outcome.record.answer;
}

// The trailing answered turns on this architecture, newest last, clipped to what the contract accepts.
export function historyFor(
  turns: Turn[],
  architecture: string,
): HistoryTurn[] | null {
  const exchanges: HistoryTurn[][] = [];
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const answer = doneAnswer(turns[i], architecture);
    if (answer === null) break;
    const question = clip(turns[i].question, MAX_TURN_CHARS);
    const reply = clip(answer, MAX_TURN_CHARS);
    if (question.length === 0 || reply.length === 0) break;
    exchanges.unshift([
      { role: 'user', content: question },
      { role: 'assistant', content: reply },
    ]);
  }
  const history = exchanges.flat().slice(-MAX_HISTORY_TURNS);
  return history.length > 0 ? history : null;
}

export function followUpFor(
  turn: Turn,
  architectures: Architecture[],
): string | null {
  const lane = turn.lanes.length === 1 ? turn.lanes[0] : null;
  if (lane === null || doneAnswer(turn, lane.architecture) === null) {
    return null;
  }
  const entry = architectures.find((item) => item.id === lane.architecture);
  const sample = entry?.samples.find((item) => item.question === turn.question);
  return sample?.follow_up ?? null;
}

// Two lanes never share an architecture, so a compare always shows two different traces.
export function otherArchitecture(
  architectures: Architecture[],
  taken: string,
  preferred: string,
): string {
  if (preferred !== taken) return preferred;
  return architectures.find((item) => item.id !== taken)?.id ?? preferred;
}
