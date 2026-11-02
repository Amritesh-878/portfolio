import type { Catalog, MetaIntent } from '@/lib/rag-lab/schema';

// Whole-question patterns only: a loose match would answer a real corpus question with canned text.
const META_PATTERNS: ReadonlyArray<{ intent: MetaIntent; pattern: RegExp }> = [
  {
    intent: 'greeting',
    pattern:
      /^(hi|hello|hey|hiya|howdy|yo|greetings|good (morning|afternoon|evening))( there)?$/,
  },
  {
    intent: 'what_is_this',
    pattern:
      /^(what('s| is) (this|this (page|demo|site)|(the )?rag lab)|what am i looking at|what does this (page|demo) do)$/,
  },
  {
    intent: 'what_can_you_do',
    pattern:
      /^(what can you do( here)?|what can i do here|how do i use (this|it)|help)$/,
  },
  {
    intent: 'which_should_i_pick',
    pattern:
      /^(which (one|architecture) should i (pick|choose|use|try)( first)?|which (one|architecture) is (the )?best|what should i (pick|choose|try)( first)?)$/,
  },
  {
    intent: 'what_do_you_know',
    pattern:
      /^(what do you know( about)?|what (topics|subjects) do you (know|cover)|what('s| is) in (the|your) corpus|what can i ask( about)?)$/,
  },
];

// Phones type a curly apostrophe, which the patterns spell straight.
const RIGHT_SINGLE_QUOTE = String.fromCodePoint(0x2019);

function normalize(question: string): string {
  return question
    .toLowerCase()
    .replaceAll(RIGHT_SINGLE_QUOTE, "'")
    .replace(/\s+/g, ' ')
    .replace(/[\s?!.]+$/, '')
    .trim();
}

export function matchMetaIntent(question: string): MetaIntent | null {
  const text = normalize(question);
  return (
    META_PATTERNS.find(({ pattern }) => pattern.test(text))?.intent ?? null
  );
}

// A matched intent without catalog text falls through to the Space rather than inventing an answer.
export function metaAnswer(question: string, catalog: Catalog): string | null {
  const intent = matchMetaIntent(question);
  return intent === null ? null : (catalog.meta_answers[intent] ?? null);
}
