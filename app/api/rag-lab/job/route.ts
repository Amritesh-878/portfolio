import { job, spaceConfig } from '@/lib/rag-lab/client';
import { errorResponse, forward } from '@/lib/rag-lab/http';
import { parseJobRequest } from '@/lib/rag-lab/schema';

export const runtime = 'nodejs';

// A POST so the job id stays out of URLs and request logs; a poll is never charged, so it never touches the limiter.
export async function POST(request: Request): Promise<Response> {
  const config = spaceConfig();
  if (!config) return errorResponse('not_configured');
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return errorResponse('bad_request');
    throw error;
  }
  const parsed = parseJobRequest(body);
  if (!parsed.ok) return errorResponse(parsed.code);
  return forward(await job(config, parsed.jobId));
}
