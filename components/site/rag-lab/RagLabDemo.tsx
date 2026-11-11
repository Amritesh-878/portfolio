'use client';

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  OptionPicker,
  type PickerOption,
} from '@/components/site/chat/OptionPicker';
import { Starters } from '@/components/site/chat/Starters';
import { browserDeps, getJson } from '@/components/site/rag-lab/browser';
import { describeOutcome } from '@/components/site/rag-lab/copy';
import { LaneCard } from '@/components/site/rag-lab/LaneCard';
import {
  type AskOutcome,
  errorOutcome,
  runAsk,
} from '@/components/site/rag-lab/run';
import { SamplesModal } from '@/components/site/rag-lab/SamplesModal';
import {
  type Turn,
  canContinue,
  canRetry,
  followUpFor,
  historyFor,
  isThinking,
  otherArchitecture,
  sessionReducer,
  takesHistory,
} from '@/components/site/rag-lab/session';
import { pickStarters } from '@/components/site/rag-lab/starters';
import {
  type Architecture,
  type Catalog,
  type HistoryTurn,
  MAX_QUESTION_CHARS,
  isApiErrorBody,
  isCatalog,
} from '@/lib/rag-lab/schema';

const LANE_FAILED: AskOutcome = {
  kind: 'unavailable',
  code: 'space_unavailable',
  retryAfterS: null,
};

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: Catalog }
  | { status: 'error'; outcome: AskOutcome };

interface PendingTurn {
  id: number;
  question: string;
  history: HistoryTurn[] | null;
  architectures: string[];
}

// The warm call is free and never charged, so a cold Space is re-checked for a few minutes, then left alone.
const WARM_RECHECK_MS = 10_000;
const WARM_RECHECKS = 18;
// Five starters like the twin keep the input above the fold, four on phones; the samples modal holds the rest.
const STARTERS_ON_PHONE = 4;
const STARTERS_ON_DESKTOP = 5;

const SPACE_DOWN: AskOutcome = {
  kind: 'unavailable',
  code: 'space_unavailable',
  retryAfterS: null,
};

const PILL =
  'flex h-8 items-center rounded-full border border-fd-border px-3 font-mono text-xs text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary';

function isReadyReply(body: unknown): boolean {
  return (
    typeof body === 'object' &&
    body !== null &&
    'ready' in body &&
    body.ready === true
  );
}

function catalogOutcome(body: unknown): AskOutcome {
  return isApiErrorBody(body) ? errorOutcome(body.error) : SPACE_DOWN;
}

function pickerOptions(architectures: Architecture[]): PickerOption[] {
  return architectures.map((entry) => ({
    id: entry.id,
    label: entry.name,
    description: entry.description,
  }));
}

function nextAfter(architectures: Architecture[], id: string): string {
  const index = architectures.findIndex((entry) => entry.id === id);
  return architectures[(index + 1) % architectures.length].id;
}

// The lanes still owed after this one, so a retry carries a compare through to its end.
function lanesToRun(turn: Turn, from: number): number[] {
  return [
    from,
    ...turn.lanes.flatMap((lane, i) =>
      i > from &&
      (lane.state.phase === 'queued' || lane.state.phase === 'skipped')
        ? [i]
        : [],
    ),
  ];
}

export function RagLabDemo() {
  const [catalogState, setCatalogState] = useState<CatalogState>({
    status: 'loading',
  });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [ready, setReady] = useState<boolean | null>(null);
  const [turns, dispatch] = useReducer(sessionReducer, []);
  const [input, setInput] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [compareWith, setCompareWith] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const samplesButtonRef = useRef<HTMLButtonElement>(null);

  const thinking = isThinking(turns);

  useEffect(() => {
    let cancelled = false;
    getJson('/api/rag-lab/architectures')
      .then(({ status, body }) => {
        if (cancelled) return;
        setCatalogState(
          status === 200 && isCatalog(body)
            ? { status: 'ready', catalog: body }
            : { status: 'error', outcome: catalogOutcome(body) },
        );
      })
      .catch((error: unknown) => {
        if (!(error instanceof TypeError)) throw error;
        if (!cancelled)
          setCatalogState({ status: 'error', outcome: SPACE_DOWN });
      });
    return () => {
      cancelled = true;
    };
  }, [catalogAttempt]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let checks = 0;
    // A dropped check is transient, so the chain keeps its remaining attempts rather than leaving "waking up" on screen.
    const recheck = () => {
      if (cancelled || checks >= WARM_RECHECKS) return;
      checks += 1;
      timer = setTimeout(check, WARM_RECHECK_MS);
    };
    const check = () => {
      getJson('/api/rag-lab/warm')
        .then(({ status, body }) => {
          if (cancelled) return;
          // A 503 here means not configured, which the catalog already explains.
          if (status === 503) return;
          if (status !== 200) {
            recheck();
            return;
          }
          const isReady = isReadyReply(body);
          setReady(isReady);
          if (!isReady) recheck();
        })
        .catch((error: unknown) => {
          if (!(error instanceof TypeError)) throw error;
          if (!cancelled) recheck();
        });
    };
    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!thinking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [thinking]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    // Follow new answers only when the reader is near the bottom, never while they re-read.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) {
      el.scrollTo({ top: el.scrollHeight });
    }
  }, [turns]);

  // Sequential on purpose: the Space allows one question in flight per visitor, so a parallel second ask is a certain busy.
  const runLanes = useCallback(
    async (turn: PendingTurn, indices: number[], catalog: Catalog) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      let lastLane = indices[0] ?? 0;
      try {
        for (const [position, lane] of indices.entries()) {
          lastLane = lane;
          const id = turn.architectures[lane];
          const entry = catalog.architectures.find((item) => item.id === id);
          const startedAt = Date.now();
          dispatch({ type: 'start', turnId: turn.id, lane, at: startedAt });
          setNow(startedAt);
          const outcome = await runAsk(
            {
              architecture: id,
              question: turn.question,
              history: turn.history,
              slowS: entry?.slow_s ?? 0,
            },
            browserDeps,
            controller.signal,
          );
          if (outcome.kind === 'aborted') return;
          dispatch({ type: 'finish', turnId: turn.id, lane, outcome });
          if (!canContinue(outcome)) {
            for (const rest of indices.slice(position + 1)) {
              dispatch({ type: 'skip', turnId: turn.id, lane: rest });
            }
            break;
          }
        }
      } catch {
        // An unexpected throw must still land the lane, or it stays thinking and every control stays disabled.
        dispatch({
          type: 'finish',
          turnId: turn.id,
          lane: lastLane,
          outcome: LANE_FAILED,
        });
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [],
  );

  if (catalogState.status !== 'ready') {
    const copy =
      catalogState.status === 'error'
        ? describeOutcome(catalogState.outcome, 'The demo')
        : null;
    return (
      <div className="not-prose mb-2 mt-4 flex flex-col items-center p-4 pt-4 text-center sm:p-6 sm:pt-10">
        {copy === null ? (
          <p className="text-sm text-fd-muted-foreground">
            Loading the architectures.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-2" role="status">
            <h2 className="font-mono text-lg font-medium text-fd-foreground">
              {copy.title}
            </h2>
            <p className="max-w-md text-sm text-fd-muted-foreground">
              {copy.body}
            </p>
            {catalogState.status === 'error' &&
            canRetry(catalogState.outcome) ? (
              <button
                type="button"
                onClick={() => {
                  setCatalogState({ status: 'loading' });
                  setCatalogAttempt((n) => n + 1);
                }}
                className="mt-2 rounded-full border border-fd-border px-4 py-1.5 font-mono text-xs text-fd-foreground hover:border-fd-primary/60 hover:text-fd-primary"
              >
                try again
              </button>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  const { catalog } = catalogState;
  const architectures = catalog.architectures;
  const byId = new Map(architectures.map((entry) => [entry.id, entry]));
  const current = chosen ?? architectures[0].id;
  const comparing = compareWith !== null && architectures.length > 1;
  const second = comparing
    ? otherArchitecture(architectures, current, compareWith)
    : null;
  const answered = turns.some((turn) =>
    turn.lanes.some(
      (lane) =>
        lane.state.phase === 'finished' && lane.state.outcome.kind === 'done',
    ),
  );
  const waking = ready === false && !answered;
  const lastTurn = turns.at(-1);
  const followUp =
    lastTurn && !thinking ? followUpFor(lastTurn, architectures) : null;

  const ask = (question: string, lanes: string[]) => {
    const text = question.trim();
    if (thinking || text.length === 0) return;
    const entry = byId.get(lanes[0]);
    const history =
      lanes.length === 1 && entry && takesHistory(entry)
        ? historyFor(turns, lanes[0])
        : null;
    const turn: PendingTurn = {
      id: nextId.current,
      question: text,
      history,
      architectures: lanes,
    };
    nextId.current += 1;
    dispatch({ type: 'ask', ...turn });
    setInput('');
    void runLanes(
      turn,
      lanes.map((_, i) => i),
      catalog,
    );
  };

  const lanesFor = (first: string): string[] => {
    if (!comparing || compareWith === null) return [first];
    const other = otherArchitecture(architectures, first, compareWith);
    if (other !== compareWith) setCompareWith(other);
    return [first, other];
  };

  const choose = (id: string) => {
    setChosen(id);
    if (compareWith !== null) {
      setCompareWith(otherArchitecture(architectures, id, compareWith));
    }
  };

  const retry = (turn: Turn, lane: number) => {
    if (thinking) return;
    void runLanes(
      {
        id: turn.id,
        question: turn.question,
        history: turn.history,
        architectures: turn.lanes.map((item) => item.architecture),
      },
      lanesToRun(turn, lane),
      catalog,
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(input, lanesFor(current));
  };

  const starters = pickStarters(architectures, STARTERS_ON_DESKTOP);
  const onPhone = starters.slice(0, STARTERS_ON_PHONE);
  const wider = starters.slice(STARTERS_ON_PHONE, STARTERS_ON_DESKTOP);
  // Matched by position, not by text: two architectures can share a first sample question.
  const pickStarterAt = (index: number) => {
    const entry = starters[index];
    if (!entry) return;
    choose(entry.id);
    ask(entry.question, lanesFor(entry.id));
  };

  return (
    // The page renders this inside prose, and the modal sits outside the thread, so both opt out together.
    <div className="not-prose">
      <div
        className={`mb-2 mt-4 flex flex-col ${
          turns.length > 0
            ? 'h-[calc(100dvh-16rem)] min-h-[460px] sm:h-[calc(100dvh-22rem)]'
            : ''
        }`}
      >
        <div
          ref={threadRef}
          role="log"
          aria-label="Answers from the RAG Lab demo"
          className="flex-1 overflow-y-auto p-4 sm:p-6"
        >
          {turns.length === 0 ? (
            <div className="flex h-full flex-col items-center gap-6 pt-4 text-center sm:pb-10 sm:pt-10">
              <div>
                <h2 className="font-mono text-lg font-medium text-fd-foreground">
                  Ask my RAG architectures
                </h2>
                <p className="mt-1 text-sm text-fd-muted-foreground">
                  Each answers only from the same corpus, and shows the chunks
                  and the steps behind its answer.
                </p>
              </div>
              <div className="flex w-full max-w-md flex-col gap-2">
                <Starters
                  questions={onPhone.map((item) => item.question)}
                  tags={onPhone.map((item) => item.name)}
                  onPick={(_question, index) => pickStarterAt(index)}
                />
                {wider.length > 0 ? (
                  <div className="hidden sm:block">
                    <Starters
                      questions={wider.map((item) => item.question)}
                      tags={wider.map((item) => item.name)}
                      onPick={(_question, index) =>
                        pickStarterAt(STARTERS_ON_PHONE + index)
                      }
                    />
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              {turns.map((turn) => (
                <div key={turn.id} className="flex flex-col gap-2">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-fd-primary/10 px-3 py-2 text-sm text-fd-foreground">
                      {turn.question}
                    </div>
                  </div>
                  <div
                    className={
                      turn.lanes.length > 1
                        ? 'grid items-start gap-4 sm:grid-cols-2'
                        : 'max-w-[85%]'
                    }
                  >
                    {turn.lanes.map((lane, i) => (
                      <LaneCard
                        key={`${turn.id}-${i}`}
                        lane={lane}
                        architecture={byId.get(lane.architecture)}
                        now={now}
                        label={
                          turn.lanes.length > 1
                            ? i === 0
                              ? 'asked first'
                              : 'asked second'
                            : null
                        }
                        busy={thinking}
                        onAsk={() => retry(turn, i)}
                      />
                    ))}
                  </div>
                  {turn === lastTurn && followUp !== null ? (
                    <button
                      type="button"
                      onClick={() =>
                        ask(followUp, [turn.lanes[0].architecture])
                      }
                      className="max-w-md self-start rounded-lg border border-fd-border px-4 py-2.5 text-left text-sm text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
                    >
                      <span className="block font-mono text-xs">
                        ask the follow-up, with this exchange as history
                      </span>
                      {followUp}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {waking ? (
          <p className="px-4 pb-2 text-xs text-fd-muted-foreground">
            The demo backend is waking up. The first answer may take a little
            longer than usual.
          </p>
        ) : null}

        <form
          onSubmit={onSubmit}
          className="relative flex flex-col gap-2 border-t border-fd-border p-3"
        >
          <p className="px-1 text-xs leading-relaxed text-fd-muted-foreground">
            <span className="font-mono">corpus: </span>
            {catalog.corpus_line}. A question outside it gets an honest &quot;I
            don&apos;t know&quot;.
          </p>
          {/* Wraps instead of overflowing when two long names share a 375px row. */}
          <div className="flex flex-wrap gap-x-2 gap-y-1 px-1">
            <span className="flex h-8 items-center whitespace-nowrap font-mono text-xs text-fd-muted-foreground">
              answer with
            </span>
            <OptionPicker
              options={pickerOptions(architectures)}
              value={current}
              valueLabel={byId.get(current)?.name}
              onChange={choose}
              heading="Architecture"
              triggerLabel="Choose the architecture that answers"
            />
            {comparing && second !== null ? (
              <>
                <span className="flex h-8 items-center font-mono text-xs text-fd-muted-foreground">
                  then
                </span>
                <OptionPicker
                  options={pickerOptions(
                    architectures.filter((entry) => entry.id !== current),
                  )}
                  value={second}
                  valueLabel={byId.get(second)?.name}
                  onChange={setCompareWith}
                  heading="Compare with"
                  triggerLabel="Choose the second architecture"
                  hint="The second one is asked after the first finishes, so each answer counts as its own question."
                />
                <button
                  type="button"
                  onClick={() => setCompareWith(null)}
                  aria-label="Stop comparing"
                  className={PILL}
                >
                  x
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setCompareWith(nextAfter(architectures, current))
                }
                className={PILL}
              >
                + compare
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              name="question"
              value={input}
              maxLength={MAX_QUESTION_CHARS}
              onChange={(event) => setInput(event.target.value)}
              placeholder={`Ask ${byId.get(current)?.name ?? current}`}
              aria-label="Your question for the RAG Lab demo"
              className="min-w-0 flex-1 rounded-full border border-fd-border bg-fd-background px-4 py-2.5 text-sm text-fd-foreground outline-none transition-colors placeholder:text-fd-muted-foreground/60 focus:border-fd-primary"
            />
            <button
              ref={samplesButtonRef}
              type="button"
              onClick={() => setSamplesOpen(true)}
              aria-haspopup="dialog"
              className="rounded-full border border-fd-border px-3 font-mono text-xs text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
            >
              samples
            </button>
            <button
              type="submit"
              disabled={thinking || input.trim().length === 0}
              className="rounded-full bg-fd-primary px-5 py-2.5 font-mono text-sm font-medium text-fd-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {thinking ? '...' : 'ask'}
            </button>
          </div>
        </form>
      </div>

      <SamplesModal
        open={samplesOpen}
        architectures={architectures}
        opener={samplesButtonRef}
        onClose={() => setSamplesOpen(false)}
        onPick={(architecture, question) => {
          setSamplesOpen(false);
          choose(architecture);
          setInput(question);
          inputRef.current?.focus();
        }}
      />
    </div>
  );
}
