import { type SpaceConfig, catalog } from '@/lib/rag-lab/client';
import type { SpaceReply } from '@/lib/rag-lab/http';
import type { Catalog } from '@/lib/rag-lab/schema';

export const CATALOG_TTL_MS = 5 * 60_000;

// Per serverless instance, which is enough to keep every page load off the Space.
let cached: { catalog: Catalog; fetchedAt: number } | null = null;

export async function cachedCatalog(
  config: SpaceConfig,
  now: number,
): Promise<SpaceReply<Catalog>> {
  if (cached && now - cached.fetchedAt < CATALOG_TTL_MS) {
    return { ok: true, status: 200, body: cached.catalog };
  }
  const reply = await catalog(config);
  if (reply.ok) {
    cached = { catalog: reply.body, fetchedAt: now };
    return reply;
  }
  // A stale catalog keeps the picker rendering while the Space restarts.
  if (cached) return { ok: true, status: 200, body: cached.catalog };
  return reply;
}
