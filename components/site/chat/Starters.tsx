interface StartersProps {
  questions: string[];
  onPick: (question: string, index: number) => void;
  heading?: string;
  tags?: readonly (string | undefined)[];
}

export function Starters({ questions, onPick, heading, tags }: StartersProps) {
  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      {heading ? (
        <p className="font-mono text-xs text-fd-muted-foreground">{heading}</p>
      ) : null}
      {questions.map((question, i) => (
        <button
          key={`${i}:${question}`}
          type="button"
          onClick={() => onPick(question, i)}
          className="rounded-lg border border-fd-border px-4 py-2.5 text-left text-sm text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
        >
          {/* Floated ahead of the text so a long question wraps around the tag instead of under it. */}
          {tags?.[i] ? (
            <span className="float-right ml-3 font-mono text-xs leading-5 opacity-70">
              {tags[i]}
            </span>
          ) : null}
          {question}
        </button>
      ))}
    </div>
  );
}
