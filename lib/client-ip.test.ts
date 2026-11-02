import { describe, expect, it } from 'vitest';
import { UNKNOWN_CLIENT_IP, clientIp } from '@/lib/client-ip';

function withForwardedFor(value?: string): Request {
  const headers: Record<string, string> =
    value === undefined ? {} : { 'x-forwarded-for': value };
  return new Request('http://localhost/', { headers });
}

describe('clientIp', () => {
  it('takes the first address of the forwarded chain', () => {
    expect(clientIp(withForwardedFor(' 203.0.113.7 , 10.0.0.1'))).toBe(
      '203.0.113.7',
    );
  });

  it('falls back to unknown without the header', () => {
    expect(clientIp(withForwardedFor())).toBe(UNKNOWN_CLIENT_IP);
  });

  it('falls back to unknown when the first entry is blank', () => {
    expect(clientIp(withForwardedFor(' , 10.0.0.1'))).toBe(UNKNOWN_CLIENT_IP);
  });
});
