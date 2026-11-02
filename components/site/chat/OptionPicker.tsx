'use client';

import { useEffect, useRef, useState } from 'react';

export interface PickerOption {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface OptionPickerProps {
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  heading: string;
  triggerLabel: string;
  hint?: string;
  valueLabel?: string;
}

export function OptionPicker({
  options,
  value,
  onChange,
  heading,
  triggerLabel,
  hint,
  valueLabel,
}: OptionPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  // No `relative` here: the panel anchors to the form row so it spans the full bar on phones.
  return (
    <div ref={rootRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={triggerLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-full items-center gap-1 rounded-full border border-fd-border px-3 font-mono text-xs text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
      >
        {valueLabel ?? value}
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path
            d="M3 7.5 6 4.5 9 7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={heading}
          className="absolute inset-x-3 bottom-full z-10 mb-2 rounded-lg border border-fd-border bg-fd-card p-1 text-sm shadow-md sm:inset-x-auto sm:right-3 sm:w-64"
        >
          <div className="px-2 pb-1 pt-1.5 font-mono text-xs text-fd-muted-foreground">
            {heading}
          </div>
          {options.map((option) =>
            option.disabled ? (
              <div
                key={option.id}
                role="option"
                aria-selected={false}
                aria-disabled="true"
                className="flex w-full cursor-not-allowed items-center justify-between px-2 py-1.5 text-fd-muted-foreground/60"
              >
                <span>{option.label}</span>
                {option.description ? (
                  <span className="rounded border border-fd-border px-1.5 py-0.5 font-mono text-[10px]">
                    {option.description}
                  </span>
                ) : null}
              </div>
            ) : (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={value === option.id}
                onClick={() => pick(option.id)}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-fd-foreground transition-colors hover:bg-fd-secondary"
              >
                <span>
                  {option.label}
                  {option.description ? (
                    <span className="block text-xs text-fd-muted-foreground">
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {value === option.id ? <span aria-hidden="true">✓</span> : null}
              </button>
            ),
          )}
          {hint ? (
            <div className="mt-1 border-t border-fd-border px-2 py-1.5 text-xs leading-relaxed text-fd-muted-foreground">
              {hint}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
