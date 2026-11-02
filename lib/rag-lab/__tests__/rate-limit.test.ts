import { describe, expect, it } from 'vitest';
import {
  RAG_LAB_RATE_LIMIT_MAX,
  RAG_LAB_RATE_LIMIT_WINDOW_MS,
  ragLabRateLimit,
} from '@/lib/rag-lab/rate-limit';

describe('ragLabRateLimit', () => {
  it('refuses the ask after the per-window maximum, then frees up', () => {
    const ip = '198.51.100.1';
    for (let i = 0; i < RAG_LAB_RATE_LIMIT_MAX; i++) {
      expect(ragLabRateLimit(ip, 1_000).allowed).toBe(true);
    }
    expect(ragLabRateLimit(ip, 1_000).allowed).toBe(false);
    expect(
      ragLabRateLimit(ip, 1_000 + RAG_LAB_RATE_LIMIT_WINDOW_MS).allowed,
    ).toBe(true);
  });
});
