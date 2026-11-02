import type { Architecture } from '@/lib/rag-lab/schema';

export interface Starter {
  id: string;
  name: string;
  question: string;
}

// These mechanisms leave the richest traces, so their samples show the most on a first click.
export const STARTER_IDS = [
  'simple',
  'hyde',
  'crag',
  'self',
  'agentic',
] as const;

function starterOf(entry: Architecture): Starter | null {
  const sample = entry.samples[0];
  return sample
    ? { id: entry.id, name: entry.name, question: sample.question }
    : null;
}

export function pickStarters(
  architectures: readonly Architecture[],
  count: number,
): Starter[] {
  const preferred: readonly string[] = STARTER_IDS;
  const byId = new Map(architectures.map((entry) => [entry.id, entry]));
  const ordered = [
    ...preferred.flatMap((id) => {
      const entry = byId.get(id);
      return entry ? [entry] : [];
    }),
    ...architectures.filter((entry) => !preferred.includes(entry.id)),
  ];
  return ordered
    .flatMap((entry) => {
      const starter = starterOf(entry);
      return starter ? [starter] : [];
    })
    .slice(0, count);
}
