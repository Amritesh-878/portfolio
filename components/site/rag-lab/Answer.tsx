'use client';

import { Fragment, useState } from 'react';

import { ElkFlow } from '@/components/site/ElkFlow';
import { splitCitations } from '@/components/site/rag-lab/citations';
import { SHAPES } from '@/components/site/rag-lab/shapes';
import {
  formatScore,
  scoreLabel,
  timingLine,
  traceView,
  usageLine,
} from '@/components/site/rag-lab/trace';
import type { AnswerRecord, Architecture } from '@/lib/rag-lab/schema';

interface AnswerProps {
  record: AnswerRecord;
  architecture: Architecture | undefined;
}

const SECTION = 'text-fd-muted-foreground';

function Chunks({ record }: { record: AnswerRecord }) {
  const label = scoreLabel(record.architecture);
  return (
    <div className="flex flex-col gap-2">
      <div className={SECTION}>chunks used, with their {label}</div>
      <ol className="flex flex-col gap-2">
        {record.contexts.map((context, i) => (
          <li key={context.chunk_id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-all text-fd-foreground">
                <span className="text-fd-muted-foreground">{i + 1}. </span>
                {context.chunk_id}
              </span>
              <span className="shrink-0 text-fd-muted-foreground">
                {label} {formatScore(context.score)}
              </span>
            </div>
            <p className="line-clamp-4 break-words font-sans leading-relaxed text-fd-muted-foreground">
              {context.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Steps({ record, architecture }: AnswerProps) {
  const view = traceView(record);
  return (
    <div className="flex flex-col gap-3">
      <div className={SECTION}>trace of this answer</div>
      {architecture ? (
        <p className="font-sans leading-relaxed text-fd-foreground">
          <span className="text-fd-muted-foreground">
            What you are looking at:{' '}
          </span>
          {architecture.name} {architecture.trace_line}.
        </p>
      ) : null}
      <p className="font-sans leading-relaxed text-fd-muted-foreground">
        Every number here describes this one answer. None of it is a study
        result or a benchmark.
      </p>
      {view.items.length > 0 ? (
        <dl className="flex flex-col">
          {view.items.map((item) => (
            <div key={item.label} className="contents">
              <dt className="text-fd-muted-foreground">{item.label}</dt>
              <dd className="mb-1.5 break-words font-sans text-fd-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {view.steps.length > 0 ? (
        <ol className="flex flex-col gap-2 border-l border-fd-border pl-3">
          {view.steps.map((step, i) => (
            <li key={`${i}-${step.heading}`}>
              <div className="break-words font-sans text-fd-foreground">
                {step.heading}
              </div>
              {step.details.map((detail, j) => (
                <div
                  key={`${j}-${detail}`}
                  className="break-all text-fd-muted-foreground"
                >
                  {detail}
                </div>
              ))}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex flex-col gap-0.5 text-fd-muted-foreground">
        <span>{usageLine(record)}</span>
        <span>{timingLine(record)}</span>
      </div>
      <details>
        <summary className="cursor-pointer text-fd-muted-foreground hover:text-fd-foreground">
          raw trace fields
        </summary>
        <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-all text-[11px] text-fd-muted-foreground">
          {JSON.stringify(record.extras, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function Shape({ id }: { id: string }) {
  const shape = SHAPES[id];
  if (!shape) return null;
  return (
    <div className="flex flex-col gap-1">
      <div className={SECTION}>the shape of this architecture</div>
      <ElkFlow {...shape} />
    </div>
  );
}

export function Answer({ record, architecture }: AnswerProps) {
  const [open, setOpen] = useState(false);
  const name = architecture?.name ?? record.architecture;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm text-fd-foreground">
        {splitCitations(record.answer).map((part, i) =>
          part.kind === 'text' ? (
            <Fragment key={i}>{part.text}</Fragment>
          ) : (
            <span
              key={i}
              className="mx-0.5 inline-block rounded border border-fd-border px-1 align-baseline font-mono text-[11px] leading-4 text-fd-muted-foreground"
            >
              <span className="sr-only">source: </span>
              {part.id}
            </span>
          ),
        )}
      </div>
      <details
        className="rounded-md border border-fd-border bg-fd-background/40 text-xs"
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer px-3 py-2 font-mono text-fd-muted-foreground">
          retrieval trace · {name} · {record.contexts.length}{' '}
          {record.contexts.length === 1 ? 'chunk' : 'chunks'}
        </summary>
        <div className="flex flex-col gap-4 px-3 pb-3 font-mono">
          {record.contexts.length > 0 ? <Chunks record={record} /> : null}
          <Steps record={record} architecture={architecture} />
          {/* Laid out only once opened, so a long thread does not run ELK for every answer. */}
          {open ? <Shape id={record.architecture} /> : null}
        </div>
      </details>
    </div>
  );
}
