import { describe, it, expect } from 'vitest';
import {
  isTokenStale,
  parseRefreshResponse,
  refreshOAuthToken,
  freshestCreds,
  CLAUDE_OAUTH_CLIENT_ID,
  CLAUDE_TOKEN_ENDPOINT,
} from '../../src/usage/internal/oauth-refresh.js';

describe('isTokenStale', () => {
  const now = 1_000_000;

  it('treats a missing expiry as stale', () => {
    expect(isTokenStale(null, now)).toBe(true);
  });

  it('treats an already-expired token as stale', () => {
    expect(isTokenStale(now - 1, now)).toBe(true);
  });

  it('treats a token expiring within the buffer as stale', () => {
    // expires 30s out, default buffer is 60s
    expect(isTokenStale(now + 30_000, now)).toBe(true);
  });

  it('treats a token well past the buffer as fresh', () => {
    expect(isTokenStale(now + 10 * 60_000, now)).toBe(false);
  });

  it('honours a custom buffer', () => {
    expect(isTokenStale(now + 30_000, now, 10_000)).toBe(false);
  });
});

describe('freshestCreds', () => {
  const at = (expiresAt: number | null) => ({ accessToken: 'a', refreshToken: 'r', expiresAt });

  it('returns null when both are null', () => {
    expect(freshestCreds(null, null)).toBeNull();
  });

  it('returns the non-null one', () => {
    const c = at(100);
    expect(freshestCreds(c, null)).toBe(c);
    expect(freshestCreds(null, c)).toBe(c);
  });

  it('picks the credential with the later expiry', () => {
    const older = at(100);
    const newer = at(200);
    expect(freshestCreds(older, newer)).toBe(newer);
    expect(freshestCreds(newer, older)).toBe(newer);
  });

  it('prefers a dated expiry over a null expiry', () => {
    const dated = at(100);
    const undated = at(null);
    expect(freshestCreds(undated, dated)).toBe(dated);
  });
});

describe('parseRefreshResponse', () => {
  const now = 1_000_000;
  const prev = 'old-refresh';

  it('returns new creds on 200, computing expiresAt from expires_in (seconds)', () => {
    const body = JSON.stringify({
      access_token: 'new-access',
      refresh_token: 'new-refresh',
      expires_in: 3600,
    });
    const res = parseRefreshResponse(200, body, now, prev);
    expect(res).toEqual({
      ok: true,
      creds: { accessToken: 'new-access', refreshToken: 'new-refresh', expiresAt: now + 3600 * 1000 },
    });
  });

  it('preserves the previous refresh token when the response omits one', () => {
    const body = JSON.stringify({ access_token: 'new-access', expires_in: 3600 });
    const res = parseRefreshResponse(200, body, now, prev);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.creds.refreshToken).toBe(prev);
  });

  it('classifies invalid_grant as terminal', () => {
    const body = JSON.stringify({ error: 'invalid_grant', error_description: 'expired' });
    const res = parseRefreshResponse(400, body, now, prev);
    expect(res).toMatchObject({ ok: false, kind: 'terminal' });
  });

  it('classifies other non-200 responses as transient', () => {
    const res = parseRefreshResponse(503, 'gateway down', now, prev);
    expect(res).toMatchObject({ ok: false, kind: 'transient' });
  });

  it('treats an unparseable 200 body as transient', () => {
    const res = parseRefreshResponse(200, 'not json', now, prev);
    expect(res).toMatchObject({ ok: false, kind: 'transient' });
  });
});

describe('refreshOAuthToken', () => {
  const now = 1_000_000;

  it('POSTs a form-encoded refresh grant to the Claude token endpoint', async () => {
    let captured: { url: string; init: RequestInit } | null = null;
    const fetchFn = (url: string, init: RequestInit) => {
      captured = { url, init };
      return Promise.resolve(
        new Response(JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_in: 3600 }), {
          status: 200,
        }),
      );
    };

    const res = await refreshOAuthToken('the-refresh-token', { fetchFn, now });

    expect(res).toMatchObject({ ok: true, creds: { accessToken: 'a' } });
    expect(captured!.url).toBe(CLAUDE_TOKEN_ENDPOINT);
    expect(captured!.init.method).toBe('POST');
    expect((captured!.init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/x-www-form-urlencoded',
    );
    const body = new URLSearchParams(captured!.init.body as string);
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('the-refresh-token');
    expect(body.get('client_id')).toBe(CLAUDE_OAUTH_CLIENT_ID);
  });

  it('maps a network error to a transient failure (no throw)', async () => {
    const fetchFn = () => Promise.reject(new Error('ECONNRESET'));
    const res = await refreshOAuthToken('r', { fetchFn, now });
    expect(res).toMatchObject({ ok: false, kind: 'transient' });
  });
});
