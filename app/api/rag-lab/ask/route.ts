import { isIP } from 'node:net';
import { injectionQuip } from '@/lib/chat/injection';
import { clientIp } from '@/lib/client-ip';
import { askAllowingOneBusy } from '@/lib/rag-lab/ask';
import { cachedCatalog } from '@/lib/rag-lab/catalog-cache';
import { spaceConfig, visitorId } from '@/lib/rag-lab/client';
import { errorResponse, forward, replyJson } from '@/lib/rag-lab/http';
import { isDemoInjectionAttempt } from '@/lib/rag-lab/injection';
import { metaAnswer } from '@/lib/rag-lab/meta';
import { ragLabRateLimit } from '@/lib/rag-lab/rate-limit';
import { type LocalAnswer, parseAskRequest } from '@/lib/rag-lab/schema';

export const runtime = 'nodejs';
// The Space holds an ask up to 25 s, and one busy retry adds its wait on top.
export const maxDuration = 40;

function localAnswer(reason: LocalAnswer['reason'], answer: string): Response {
  const body: LocalAnswer = { status: 'local', reason, answer };
  return replyJson(body, 200);
}

export async function POST(request: Request): Promise<Response> {
  const startedAt = Date.now();
  const config = spaceConfig();
  if (!config) return errorResponse('not_configured');

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return errorResponse('bad_request');
    throw error;
  }

  const catalog = await cachedCatalog(config, startedAt);
  if (!catalog.ok) return forward(catalog);
  const parsed = parseAskRequest(
    body,
    catalog.body.architectures.map((entry) => entry.id),
  );
  if (!parsed.ok) return errorResponse(parsed.code);
  const { question, history } = parsed.value;

  // Assistant turns are never screened: they quote the corpus back, so a grounded answer would bounce the follow-up.
  const screened = [
    question,
    ...(history ?? [])
      .filter((turn) => turn.role === 'user')
      .map((turn) => turn.content),
  ];
  if (screened.some(isDemoInjectionAttempt)) {
    return localAnswer('injection', injectionQuip(Math.random()));
  }
  const meta = metaAnswer(question, catalog.body);
  if (meta !== null) return localAnswer('meta', meta);

  // Hashing the 'unknown' fallback would put every such visitor in one bucket on the Space.
  const ip = clientIp(request);
  if (isIP(ip) === 0) return errorResponse('bad_visitor');
  const limit = ragLabRateLimit(ip, startedAt);
  if (!limit.allowed) {
    return errorResponse('rate_limited', Math.ceil(limit.retryAfterMs / 1000));
  }

  return forward(
    await askAllowingOneBusy(
      config,
      visitorId(ip, config.token),
      parsed.value,
      startedAt,
    ),
  );
}
