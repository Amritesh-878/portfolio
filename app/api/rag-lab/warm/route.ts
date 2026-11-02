import { health, spaceConfig } from '@/lib/rag-lab/client';
import { errorResponse, replyJson } from '@/lib/rag-lab/http';

export const runtime = 'nodejs';

export async function GET(): Promise<Response> {
  const config = spaceConfig();
  if (!config) return errorResponse('not_configured');
  return replyJson({ ready: await health(config) }, 200);
}
