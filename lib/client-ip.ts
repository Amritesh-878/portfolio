export const UNKNOWN_CLIENT_IP = 'unknown';

// One parser for every route, so the limiters and the demo's visitor id never disagree about who a visitor is.
export function clientIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    UNKNOWN_CLIENT_IP
  );
}
