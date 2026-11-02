import Link from 'next/link';
import type { Metadata } from 'next';

import { RagLabDemo } from '@/components/site/rag-lab/RagLabDemo';

// Unlisted: noindex here rather than a robots.txt Disallow, since a blocked crawler never reads the noindex.
export const metadata: Metadata = {
  title: 'RAG Lab',
  robots: { index: false, follow: false },
};

export default function RagLabPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="font-mono text-2xl font-medium text-fd-foreground">
          RAG Lab
        </h1>
        <Link
          href="/"
          className="font-mono text-sm text-fd-muted-foreground hover:text-fd-primary"
        >
          back to the site
        </Link>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fd-muted-foreground">
        Eight retrieval-augmented generation architectures I built for my RAG
        Lab study, all answering from the same fixed corpus. Pick one, ask a
        question, and see its answer, the chunks it used and what it did on the
        way.
      </p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fd-muted-foreground">
        This shows how each architecture works. It is not the study&apos;s
        results, and it shows no evaluation scores.
      </p>
      <div className="mt-8">
        <RagLabDemo />
      </div>
    </main>
  );
}
