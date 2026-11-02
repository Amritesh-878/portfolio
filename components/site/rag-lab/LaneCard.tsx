'use client';

import { Answer } from '@/components/site/rag-lab/Answer';
import {
  INJECTION_REPLY,
  describeOutcome,
  localNote,
  waitingLine,
} from '@/components/site/rag-lab/copy';
import { type Lane, canRetry } from '@/components/site/rag-lab/session';
import type { Architecture } from '@/lib/rag-lab/schema';

interface LaneCardProps {
  lane: Lane;
  architecture: Architecture | undefined;
  now: number;
  label: string | null;
  busy: boolean;
  onAsk: () => void;
}

const BUTTON =
  'self-start rounded-full border border-fd-border px-4 py-1.5 font-mono text-xs text-fd-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary disabled:opacity-50';

function Body({ lane, architecture, now, busy, onAsk }: LaneCardProps) {
  const name = architecture?.name ?? lane.architecture;
  const { state } = lane;
  switch (state.phase) {
    case 'queued':
      return (
        <p className="text-sm text-fd-muted-foreground">
          Waits for the first answer, since the demo runs one question at a
          time.
        </p>
      );
    case 'skipped':
      return (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-fd-muted-foreground">
            Not asked, because the first answer did not come back.
          </p>
          <button
            type="button"
            className={BUTTON}
            disabled={busy}
            onClick={onAsk}
          >
            ask {name} now
          </button>
        </div>
      );
    case 'thinking': {
      const elapsed = Math.max(0, Math.floor((now - state.startedAt) / 1000));
      return (
        <p className="text-sm text-fd-muted-foreground">
          {architecture ? waitingLine(architecture, elapsed) : 'Working.'}{' '}
          {/* The thread is a live log, so a ticking counter would be read out every second. */}
          <span aria-hidden="true" className="font-mono text-xs tabular-nums">
            {elapsed} s
          </span>
        </p>
      );
    }
    case 'finished': {
      const { outcome } = state;
      if (outcome.kind === 'done') {
        return <Answer record={outcome.record} architecture={architecture} />;
      }
      if (outcome.kind === 'local') {
        return (
          <div className="flex flex-col gap-1">
            <p className="whitespace-pre-wrap break-words text-sm text-fd-foreground">
              {outcome.reason === 'injection'
                ? INJECTION_REPLY
                : outcome.answer}
            </p>
            <p className="font-mono text-xs text-fd-muted-foreground">
              {localNote(outcome.reason)}
            </p>
          </div>
        );
      }
      const copy = describeOutcome(outcome, name);
      return (
        <div className="flex flex-col gap-2" role="status">
          <p className="text-sm font-medium text-fd-foreground">{copy.title}</p>
          <p className="text-sm text-fd-muted-foreground">{copy.body}</p>
          {canRetry(outcome) ? (
            <button
              type="button"
              className={BUTTON}
              disabled={busy}
              onClick={onAsk}
            >
              ask again
            </button>
          ) : null}
        </div>
      );
    }
  }
}

export function LaneCard(props: LaneCardProps) {
  const { lane, architecture, label } = props;
  const answered =
    lane.state.phase === 'finished' && lane.state.outcome.kind === 'done';
  // A finished answer carries its own padding, so the plain states match its left edge.
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {label ? (
        <div className="px-3 font-mono text-xs text-fd-muted-foreground">
          <span className="text-fd-primary">
            {architecture?.name ?? lane.architecture}
          </span>{' '}
          · {label}
        </div>
      ) : null}
      {answered ? (
        <Body {...props} />
      ) : (
        <div className="px-3 py-2">
          <Body {...props} />
        </div>
      )}
    </div>
  );
}
