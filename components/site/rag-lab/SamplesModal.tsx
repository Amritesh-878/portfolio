'use client';

import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';

import type { Architecture } from '@/lib/rag-lab/schema';

interface SamplesModalProps {
  open: boolean;
  architectures: Architecture[];
  opener: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onPick: (architecture: string, question: string) => void;
}

const FOCUSABLE =
  'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function SamplesModal({
  open,
  architectures,
  opener,
  onClose,
  onPick,
}: SamplesModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const picked = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      picked.current = false;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // A pick moves focus to the input instead, so only a dismissal returns it to the opener.
  const onDialogClose = () => {
    if (!picked.current) opener.current?.focus();
    onClose();
  };

  // showModal makes the page inert, but Tab can still escape to the browser chrome without this.
  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE),
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  // Closing first lets the browser restore focus to the opener before the page moves it to the input.
  const pick = (architecture: string, question: string) => {
    picked.current = true;
    dialogRef.current?.close();
    onPick(architecture, question);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="rag-lab-samples-title"
      onClose={onDialogClose}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-lg border border-fd-border bg-fd-background p-0 text-fd-foreground shadow-lg backdrop:bg-black/50"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-fd-border px-4 py-3">
          <h2
            id="rag-lab-samples-title"
            className="font-mono text-sm font-medium text-fd-foreground"
          >
            Sample questions
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-full border border-fd-border px-3 py-1 font-mono text-xs text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
          >
            close
          </button>
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto px-4 py-4">
          <p className="text-xs leading-relaxed text-fd-muted-foreground">
            Each one was written to show its architecture at work. Picking one
            fills the question and selects the architecture; nothing is sent
            until you press ask.
          </p>
          {architectures.map((architecture) => (
            <section key={architecture.id} className="flex flex-col gap-2">
              <div>
                <h3 className="font-mono text-xs text-fd-primary">
                  {architecture.name}
                </h3>
                <p className="text-xs text-fd-muted-foreground">
                  {architecture.description}
                </p>
              </div>
              {architecture.samples.map((sample) => (
                <button
                  key={sample.question}
                  type="button"
                  onClick={() => pick(architecture.id, sample.question)}
                  className="rounded-lg border border-fd-border px-3 py-2 text-left text-sm text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
                >
                  {sample.question}
                  {sample.follow_up ? (
                    <span className="mt-1 block text-xs">
                      then offers the follow-up: {sample.follow_up}
                    </span>
                  ) : null}
                </button>
              ))}
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
