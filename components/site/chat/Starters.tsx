interface StartersProps {
  questions: string[];
  onPick: (question: string) => void;
  heading?: string;
}

export function Starters({ questions, onPick, heading }: StartersProps) {
  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      {heading ? (
        <p className="font-mono text-xs text-fd-muted-foreground">{heading}</p>
      ) : null}
      {questions.map((question) => (
        <button
          key={question}
          type="button"
          onClick={() => onPick(question)}
          className="rounded-lg border border-fd-border px-4 py-2.5 text-left text-sm text-fd-muted-foreground transition-colors hover:border-fd-primary/60 hover:text-fd-primary"
        >
          {question}
        </button>
      ))}
    </div>
  );
}
