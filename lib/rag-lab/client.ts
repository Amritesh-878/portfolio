import { createHmac } from 'node:crypto';
import { type SpaceReply, unavailableReply } from '@/lib/rag-lab/http';
import {
  type AskRequest,
  type Catalog,
  type JobView,
  isApiErrorBody,
  isCatalog,
  isJobView,
} from '@/lib/rag-lab/schema';

export interface SpaceConfig {
  url: string;
  token: string;
}

export const HEALTH_TIMEOUT_MS = 3_000;
export const CATALOG_TIMEOUT_MS = 8_000;
// The Space holds an ask up to 25 s before it answers 202, plus transport overhead.
export const ASK_TIMEOUT_MS = 28_000;
export const JOB_TIMEOUT_MS = 10_000;

export function spaceConfig(): SpaceConfig | null {
  const url = process.env.RAG_LAB_URL?.trim();
  const token = process.env.RAG_LAB_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

// Hosting is undecided: a gated Space would move the token to a custom header here and nowhere else.
function authHeaders(config: SpaceConfig): Record<string, string> {
  return { authorization: `Bearer ${config.token}` };
}

export function visitorId(ip: string, token: string): string {
  return createHmac('sha256', token).update(ip).digest('hex');
}

// fetch rejects with TypeError on a network failure and DOMException on its timeout; JSON.parse with SyntaxError.
function isTransportFailure(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    error instanceof SyntaxError ||
    (error instanceof DOMException &&
      (error.name === 'TimeoutError' || error.name === 'AbortError'))
  );
}

async function request<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  successStatuses: readonly number[],
  isSuccessBody: (body: unknown) => body is T,
): Promise<SpaceReply<T>> {
  let status: number;
  let body: unknown;
  try {
    const response = await fetch(url, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    status = response.status;
    body = JSON.parse(await response.text());
  } catch (error) {
    if (isTransportFailure(error)) return unavailableReply();
    throw error;
  }
  if (successStatuses.includes(status) && isSuccessBody(body)) {
    return { ok: true, status, body };
  }
  if (status >= 400 && isApiErrorBody(body)) return { ok: false, status, body };
  return unavailableReply();
}

export async function health(config: SpaceConfig): Promise<boolean> {
  try {
    const response = await fetch(`${config.url}/healthz`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    return response.status === 200;
  } catch (error) {
    if (isTransportFailure(error)) return false;
    throw error;
  }
}

export function catalog(config: SpaceConfig): Promise<SpaceReply<Catalog>> {
  return request(
    `${config.url}/architectures`,
    { headers: authHeaders(config) },
    CATALOG_TIMEOUT_MS,
    [200],
    isCatalog,
  );
}

export function ask(
  config: SpaceConfig,
  visitor: string,
  body: AskRequest,
): Promise<SpaceReply<JobView>> {
  return request(
    `${config.url}/ask`,
    {
      method: 'POST',
      headers: {
        ...authHeaders(config),
        'content-type': 'application/json',
        'x-visitor-id': visitor,
      },
      body: JSON.stringify(body),
    },
    ASK_TIMEOUT_MS,
    [200, 202],
    isJobView,
  );
}

export function job(
  config: SpaceConfig,
  jobId: string,
): Promise<SpaceReply<JobView>> {
  return request(
    `${config.url}/jobs/${encodeURIComponent(jobId)}`,
    { headers: authHeaders(config) },
    JOB_TIMEOUT_MS,
    [200, 202],
    isJobView,
  );
}
