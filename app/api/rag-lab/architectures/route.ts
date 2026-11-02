import { cachedCatalog } from '@/lib/rag-lab/catalog-cache';
import { spaceConfig } from '@/lib/rag-lab/client';
import { errorResponse, forward } from '@/lib/rag-lab/http';

export const runtime = 'nodejs';

export async function GET(): Promise<Response> {
  const config = spaceConfig();
  if (!config) return errorResponse('not_configured');
  return forward(await cachedCatalog(config, Date.now()));
}
