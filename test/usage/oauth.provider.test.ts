import { describe, it, expect, vi } from 'vitest';
import { OAuthProvider } from '../../src/usage/providers/oauth.provider.js';
import type { OAuthCreds, RefreshResult } from '../../src/usage/internal/oauth-refresh.js';

const NOW = 1_000_000_000;
const fresh = (over: Partial<OAuthCreds> = {}): OAuthCreds => ({
  accessToken: 'fresh-token',
  refreshToken: 'refresh-1',
  expiresAt: NOW + 3_600_000,
  ...over,
});
const stale = (over: Partial<OAuthCreds> = {}): OAuthCreds => fresh({ expiresAt: NOW - 1, ...over });

const usageBody = JSON.stringify({ five_hour: { utilization: 12 } });
const usageResponse = (status = 200, body = usageBody) => new Response(body, { status });
const okRefresh = (creds: OAuthCreds): RefreshResult => ({ ok: true, creds });

function authOf(fetchMock: ReturnType<typeof vi.fn>, call = 0): string {
  const init = fetchMock.mock.calls[call]![1] as RequestInit;
  return (init.headers as Record<string, string>).Authorization;
}

describe('OAuthProvider', () => {
  it('uses a fresh token directly, without refreshing', async () => {
    const refresh = vi.fn();
    const fetchMock = vi.fn(async () => usageResponse());
    const provider = new OAuthProvider({ readCreds: () => fresh(), refresh, fetch: fetchMock, now: () => NOW });

    const usage = await provider.fetch();

    expect(usage).toMatchObject({ five_hour: { utilization: 12 } });
    expect(refresh).not.toHaveBeenCalled();
    expect(authOf(fetchMock)).toBe('Bearer fresh-token');
  });

  it('refreshes a stale token before calling the usage API', async () => {
    const refresh = vi.fn(async () => okRefresh(fresh({ accessToken: 'new-token', refreshToken: 'refresh-2' })));
    const fetchMock = vi.fn(async () => usageResponse());
    const provider = new OAuthProvider({ readCreds: () => stale(), refresh, fetch: fetchMock, now: () => NOW });

    await provider.fetch();

    expect(refresh).toHaveBeenCalledWith('refresh-1');
    expect(authOf(fetchMock)).toBe('Bearer new-token');
  });

  it('refreshes once and retries when the usage API returns 401', async () => {
    const refresh = vi.fn(async () => okRefresh(fresh({ accessToken: 'after-401' })));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(usageResponse(401, 'unauthorized'))
      .mockResolvedValueOnce(usageResponse());
    const provider = new OAuthProvider({ readCreds: () => fresh(), refresh, fetch: fetchMock, now: () => NOW });

    const usage = await provider.fetch();

    expect(usage).toMatchObject({ five_hour: { utilization: 12 } });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authOf(fetchMock, 1)).toBe('Bearer after-401');
  });

  it('throws (no retry loop) when refresh fails terminally', async () => {
    const refresh = vi.fn(async (): Promise<RefreshResult> => ({
      ok: false,
      kind: 'terminal',
      message: 'invalid_grant — re-authenticate',
    }));
    const fetchMock = vi.fn(async () => usageResponse());
    const provider = new OAuthProvider({ readCreds: () => stale(), refresh, fetch: fetchMock, now: () => NOW });

    await expect(provider.fetch()).rejects.toThrow(/invalid_grant/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not refresh twice in one tick if a freshly-refreshed token still 401s', async () => {
    const refresh = vi.fn(async () => okRefresh(fresh({ accessToken: 'newish' })));
    const fetchMock = vi.fn(async () => usageResponse(401, 'nope'));
    const provider = new OAuthProvider({ readCreds: () => stale(), refresh, fetch: fetchMock, now: () => NOW });

    await expect(provider.fetch()).rejects.toThrow(/401/);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('reuses its cached refreshed token instead of re-refreshing a stale on-disk token', async () => {
    const refresh = vi.fn(async () => okRefresh(fresh({ accessToken: 'cached-token', refreshToken: 'refresh-2' })));
    const fetchMock = vi.fn(async () => usageResponse());
    // disk always reports a stale token; the cache should win on the second tick
    const provider = new OAuthProvider({ readCreds: () => stale(), refresh, fetch: fetchMock, now: () => NOW });

    await provider.fetch(); // tick 1: stale disk → refresh → cache 'cached-token'
    refresh.mockClear();
    await provider.fetch(); // tick 2: cache is fresher than stale disk → no refresh

    expect(refresh).not.toHaveBeenCalled();
    expect(authOf(fetchMock, 1)).toBe('Bearer cached-token');
  });
});
