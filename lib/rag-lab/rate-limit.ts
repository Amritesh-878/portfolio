import { createRateLimiter } from '@/lib/rate-limit';

export const RAG_LAB_RATE_LIMIT_WINDOW_MS = 2 * 60_000;
// A memory sample pair and a compare are two asks each, so a real visitor stays under this.
export const RAG_LAB_RATE_LIMIT_MAX = 6;

export const ragLabRateLimit = createRateLimiter(
  RAG_LAB_RATE_LIMIT_WINDOW_MS,
  RAG_LAB_RATE_LIMIT_MAX,
);
