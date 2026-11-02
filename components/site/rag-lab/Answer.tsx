'use client';

import { useState } from 'react';

import { ElkFlow } from '@/components/site/ElkFlow';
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

const SUMMARY =
  'cursor-pointer px-3 py-2 font-mono text-xs text-fd-muted-foreground hover:text-fd-foreground';

function Chunks({ record }: { record: AnswerRecord }) {
  return (
    <details className="rounded-md border border-fd-border text-xs">
      <summary className={SUMMARY}>
        {record.contexts.length} chunks used, with their{' '}
        {scoreLabel(record.architecture)}
      </summary>
      <ol className="flex flex-col gap-2 px-3 pb-3">
        {record.contexts.map((context) => (
          <li key={context.chunk_id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 font-mono">
              <span className="min-w-0 break-all text-fd-foreground">
                {context.chunk_id}
              </span>
              <span className="shrink-0 text-fd-muted-foreground">
                {scoreLabel(record.architecture)} {formatScore(context.score)}
              </span>
            </div>
            <p className="line-clamp-4 break-words leading-relaxed text-fd-muted-foreground">
              {context.text}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Shape({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const shape = SHAPES[id];
  if (!shape) return null;
  return (
    <details
      className="rounded-md border border-fd-border"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className={SUMMARY}>the shape of this architecture</summary>
      {/* Laid out only once opened, so a long thread does not run ELK for every answer. */}
      {open ? (
        <div className="px-3 pb-1">
          <ElkFlow {...shape} />
        </div>
      ) : null}
    </details>
  );
}

function Trace({ record, architecture }: AnswerProps) {
  const view = traceView(record);
  return (
    <details className="rounded-md border border-fd-border text-xs">
      <summary className={SUMMARY}>trace of this answer</summary>
      <div className="flex flex-col gap-3 px-3 pb-3">
        {architecture ? (
          <p className="leading-relaxed text-fd-foreground">
            <span className="text-fd-muted-foreground">
              What you are looking at:{' '}
            </span>
            {architecture.name} {architecture.trace_line}.
          </p>
        ) : null}
        <p className="leading-relaxed text-fd-muted-foreground">
          Every number here describes this one answer. None of it is a study
          result or a benchmark.
        </p>
        {view.items.length > 0 ? (
          <dl className="flex flex-col">
            {view.items.map((item) => (
              <div key={item.label} className="contents">
                <dt className="font-mono text-fd-muted-foreground">
                  {item.label}
                </dt>
                <dd className="mb-1.5 break-words text-fd-foreground">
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
                <div className="break-words text-fd-foreground">
                  {step.heading}
                </div>
                {step.details.map((detail, j) => (
                  <div
                    key={`${j}-${detail}`}
                    className="break-all font-mono text-fd-muted-foreground"
                  >
                    {detail}
                  </div>
                ))}
              </li>
            ))}
          </ol>
        ) : null}
        <div className="flex flex-col gap-0.5 font-mono text-fd-muted-foreground">
          <span>{usageLine(record)}</span>
          <span>{timingLine(record)}</span>
        </div>
        <Shape id={record.architecture} />
        <details className="rounded-md border border-fd-border">
          <summary className={SUMMARY}>raw trace fields</summary>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all px-3 pb-3 font-mono text-[11px] text-fd-muted-foreground">
            {JSON.stringify(record.extras, null, 2)}
          </pre>
        </details>
      </div>
    </details>
  );
}

export function Answer({ record, architecture }: AnswerProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-fd-foreground">
        {record.answer}
      </p>
      {record.contexts.length > 0 ? <Chunks record={record} /> : null}
      <Trace record={record} architecture={architecture} />
    </div>
  );
}
