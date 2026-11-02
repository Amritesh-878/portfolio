import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from 'fumadocs-ui/layouts/notebook/page';
import type { Metadata } from 'next';

import { RagLabDemo } from '@/components/site/rag-lab/RagLabDemo';

// Unlisted: noindex here rather than a robots.txt Disallow, since a blocked crawler never reads the noindex.
export const metadata: Metadata = {
  title: 'RAG Lab',
  robots: { index: false, follow: false },
};

// Outside the page tree, so the breadcrumb and footer would be empty; the eyebrow copies the breadcrumb's look.
export default function RagLabPage() {
  return (
    <DocsPage
      toc={[]}
      full
      role="main"
      breadcrumb={{ enabled: false }}
      footer={{ enabled: false }}
    >
      <div className="flex items-center gap-1.5 text-sm text-fd-muted-foreground">
        <span className="truncate font-medium text-fd-primary">RAG Lab</span>
      </div>
      <DocsTitle>Demo</DocsTitle>
      <DocsDescription>
        Eight RAG architectures from my study, answering from one fixed corpus.
      </DocsDescription>
      <DocsBody>
        <RagLabDemo />
        <p>
          This shows how each architecture works. It is not the study&apos;s
          results, and it shows no evaluation scores.
        </p>
      </DocsBody>
    </DocsPage>
  );
}
