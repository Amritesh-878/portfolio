import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalog, health, spaceConfig, visitorId } from '@/lib/rag-lab/client';
import { SPACE_TOKEN, SPACE_URL, catalogFixture, spaceJson } from './fixtures';

const CONFIG = { url: SPACE_URL, token: SPACE_TOKEN };

describe('visitorId', () => {
  it('is stable for one IP', () => {
    expect(visitorId('203.0.113.7', SPACE_TOKEN)).toBe(
      visitorId('203.0.113.7', SPACE_TOKEN),
    );
  });

  it('differs across IPs', () => {
    expect(visitorId('203.0.113.7', SPACE_TOKEN)).not.toBe(
      visitorId('203.0.113.8', SPACE_TOKEN),
    );
  });

  it('is 64 lowercase hex characters', () => {
    expect(visitorId('2001:db8::1', SPACE_TOKEN)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes with the token, which is also the key', () => {
    expect(visitorId('203.0.113.7', 'a')).not.toBe(
      visitorId('203.0.113.7', 'b'),
    );
  });
});

describe('spaceConfig', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is null when either variable is missing or blank', () => {
    vi.stubEnv('RAG_LAB_URL', SPACE_URL);
    vi.stubEnv('RAG_LAB_TOKEN', '  ');
    expect(spaceConfig()).toBeNull();
    vi.stubEnv('RAG_LAB_URL', '');
    vi.stubEnv('RAG_LAB_TOKEN', SPACE_TOKEN);
    expect(spaceConfig()).toBeNull();
  });

  it('drops a trailing slash from the URL', () => {
    vi.stubEnv('RAG_LAB_URL', `${SPACE_URL}/`);
    vi.stubEnv('RAG_LAB_TOKEN', SPACE_TOKEN);
    expect(spaceConfig()).toEqual(CONFIG);
  });
});

describe('Space requests', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the bearer token on authenticated calls', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(spaceJson(catalogFixture(), 200));
    vi.stubGlobal('fetch', fetchMock);

    const reply = await catalog(CONFIG);

    expect(reply).toEqual({ ok: true, status: 200, body: catalogFixture() });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${SPACE_URL}/architectures`);
    expect(new Headers(init.headers).get('authorization')).toBe(
      `Bearer ${SPACE_TOKEN}`,
    );
  });

  it('sends no token to healthz and reads only its status', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(spaceJson({ status: 'ready' }, 200))
      .mockResolvedValueOnce(spaceJson({ status: 'starting' }, 503));
    vi.stubGlobal('fetch', fetchMock);

    expect(await health(CONFIG)).toBe(true);
    expect(await health(CONFIG)).toBe(false);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).has('authorization')).toBe(false);
  });

  it('maps a network failure to space_unavailable instead of throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    );

    const reply = await catalog(CONFIG);

    expect(reply.ok).toBe(false);
    expect(reply.status).toBe(502);
    expect(!reply.ok && reply.body.error.code).toBe('space_unavailable');
  });

  it('maps a body outside the contract to space_unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('<html>Building</html>', { status: 503 }),
        ),
    );

    const reply = await catalog(CONFIG);

    expect(!reply.ok && reply.body.error.code).toBe('space_unavailable');
  });
});
