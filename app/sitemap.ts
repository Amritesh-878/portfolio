import type { MetadataRoute } from 'next';

import { source } from '@/lib/source';

const BASE = 'https://amritesh.net';

export default function sitemap(): MetadataRoute.Sitemap {
  const urls = new Set(source.getPages().map((page) => page.url));
  urls.add('/');
  urls.add('/release-notes');
  urls.add('/rag-lab');
  return [...urls].map((url) => ({ url: new URL(url, BASE).toString() }));
}
