import { ASK_TIMEOUT_MS, type SpaceConfig, ask } from '@/lib/rag-lab/client';
import type { SpaceReply } from '@/lib/rag-lab/http';
import type { AskRequest, JobView } from '@/lib/rag-lab/schema';

// Under the ask route's maxDuration of 40 s, with room to send the response.
export const ASK_BUDGET_MS = 38_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A busy refusal that names no wait still earns its retry, so the wait falls back rather than the retry.
const DEFAULT_BUSY_WAIT_S = 5;

// Only busy is retried: it is refused before the Space reserves anything, while every other refusal will not change.
function busyRetryAfterS(reply: SpaceReply<JobView>): number | null {
  if (reply.ok || reply.status !== 429 || reply.body.error.code !== 'busy') {
    return null;
  }
  return reply.body.error.retry_after_s ?? DEFAULT_BUSY_WAIT_S;
}

export async function askAllowingOneBusy(
  config: SpaceConfig,
  visitor: string,
  body: AskRequest,
  startedAt: number,
): Promise<SpaceReply<JobView>> {
  const first = await ask(config, visitor, body);
  const retryAfterS = busyRetryAfterS(first);
  if (retryAfterS === null) return first;
  const waitMs = retryAfterS * 1000;
  if (Date.now() - startedAt + waitMs + ASK_TIMEOUT_MS > ASK_BUDGET_MS) {
    return first;
  }
  await sleep(waitMs);
  return ask(config, visitor, body);
}
