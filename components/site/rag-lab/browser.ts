import type { Posted, RunDeps } from '@/components/site/rag-lab/run';

function abortError(): DOMException {
  return new DOMException('The ask was cancelled.', 'AbortError');
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (error) {
    // A platform error page (a killed function, a proxy timeout) is not JSON; the caller reads null as unreachable.
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function getJson(path: string): Promise<Posted> {
  const response = await fetch(path, { cache: 'no-store' });
  return { status: response.status, body: await readJson(response) };
}

async function post(
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<Posted> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  return { status: response.status, body: await readJson(response) };
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

// Polling pauses while the tab is hidden and resumes on the first sign the visitor is back.
function whenVisible(signal: AbortSignal): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      document.removeEventListener('visibilitychange', onChange);
      window.removeEventListener('focus', onChange);
      signal.removeEventListener('abort', onAbort);
    };
    const onChange = () => {
      if (document.hidden) return;
      cleanup();
      resolve();
    };
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };
    document.addEventListener('visibilitychange', onChange);
    window.addEventListener('focus', onChange);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export const browserDeps: RunDeps = {
  post,
  now: () => Date.now(),
  sleep,
  whenVisible,
};
