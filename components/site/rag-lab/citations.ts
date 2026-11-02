export type AnswerPart =
  { kind: 'text'; text: string } | { kind: 'citation'; id: string };

// The model brackets citations with ASCII, fullwidth square or lenticular brackets, with or without spaces.
const CITATION =
  /[[\u3010\uFF3B]\s*source\s*[:\uFF1A]\s*([^\s\]\u3011\uFF3D]+)\s*[\]\u3011\uFF3D]/giu;

// Hyphen look-alikes the model emits inside slugs: U+2010 to U+2015, minus, small and fullwidth hyphen-minus.
const HYPHEN_LOOKALIKES = /[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/gu;

export function displayDocId(id: string): string {
  return id.replace(HYPHEN_LOOKALIKES, '-');
}

export function splitCitations(answer: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let last = 0;
  for (const match of answer.matchAll(CITATION)) {
    const start = match.index;
    if (start > last) {
      parts.push({ kind: 'text', text: answer.slice(last, start) });
    }
    parts.push({ kind: 'citation', id: displayDocId(match[1]) });
    last = start + match[0].length;
  }
  if (last < answer.length) {
    parts.push({ kind: 'text', text: answer.slice(last) });
  }
  return parts;
}
