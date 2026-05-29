/**
 * Claude Code OAuth token refresh.
 *
 * Ported from CodexBar's ClaudeOAuth module. The access token in the Keychain /
 * `.credentials.json` is short-lived; when it lapses the usage API returns 401.
 * We exchange the (long-lived) refresh token for a fresh access token via the
 * public Claude Code OAuth client.
 *
 * Best-practice guardrails to avoid hammering the auth endpoint (and getting
 * flagged): only refresh when the token is actually stale (see `isTokenStale`),
 * and distinguish a *terminal* failure (`invalid_grant` — the refresh token is
 * dead, stop trying until the user re-auths) from a *transient* one (5xx /
 * network — back off and retry next tick). The caller must not loop on a
 * terminal result.
 */

/** Public Claude Code OAuth client id (not a secret). Overridable for testing/forks. */
export const CLAUDE_OAUTH_CLIENT_ID =
  process.env.CLAUDE_OAUTH_CLIENT_ID ?? '9d1c250a-e61b-44d9-88ed-5944d1962f5e';

export const CLAUDE_TOKEN_ENDPOINT = 'https://platform.claude.com/v1/oauth/token';

/** Refresh once the token is within this many ms of expiry (or already past). */
const DEFAULT_EXPIRY_BUFFER_MS = 60_000;

export interface OAuthCreds {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds, matching the `.credentials.json` `expiresAt` field; null if unknown. */
  expiresAt: number | null;
}

export type RefreshResult =
  | { ok: true; creds: OAuthCreds }
  | { ok: false; kind: 'terminal' | 'transient'; message: string };

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Picks the credential with the later expiry (a known expiry beats an unknown
 * one). Lets us prefer whichever valid token is freshest — our in-process cache
 * or the one Claude Code just rewrote to the Keychain — without ever refreshing
 * needlessly. Ties/both-null return `a`.
 */
export function freshestCreds(a: OAuthCreds | null, b: OAuthCreds | null): OAuthCreds | null {
  if (!a) return b;
  if (!b) return a;
  const aAt = a.expiresAt ?? -Infinity;
  const bAt = b.expiresAt ?? -Infinity;
  return bAt > aAt ? b : a;
}

/** True when the token is missing, expired, or within `bufferMs` of expiring. */
export function isTokenStale(
  expiresAt: number | null,
  now: number,
  bufferMs: number = DEFAULT_EXPIRY_BUFFER_MS,
): boolean {
  if (expiresAt === null) return true;
  return now + bufferMs >= expiresAt;
}

/** Pure: turn an HTTP status + body into a {@link RefreshResult}. */
export function parseRefreshResponse(
  status: number,
  body: string,
  now: number,
  previousRefreshToken: string,
): RefreshResult {
  if (status !== 200) {
    const oauthError = extractOAuthError(body);
    if (oauthError === 'invalid_grant') {
      return {
        ok: false,
        kind: 'terminal',
        message: `invalid_grant — refresh token rejected (re-authenticate with \`claude\`)`,
      };
    }
    return { ok: false, kind: 'transient', message: `HTTP ${status}${oauthError ? ` (${oauthError})` : ''}` };
  }

  let parsed: { access_token?: string; refresh_token?: string; expires_in?: number };
  try {
    parsed = JSON.parse(body) as typeof parsed;
  } catch {
    return { ok: false, kind: 'transient', message: 'refresh response was not valid JSON' };
  }

  if (!parsed.access_token || typeof parsed.expires_in !== 'number') {
    return { ok: false, kind: 'transient', message: 'refresh response missing access_token/expires_in' };
  }

  return {
    ok: true,
    creds: {
      accessToken: parsed.access_token,
      // Rotation: the endpoint may omit a new refresh token — keep the old one.
      refreshToken: parsed.refresh_token ?? previousRefreshToken,
      expiresAt: now + parsed.expires_in * 1000,
    },
  };
}

/** Thin I/O wrapper: POST the refresh grant and parse it. Never throws. */
export async function refreshOAuthToken(
  refreshToken: string,
  opts: { fetchFn?: FetchLike; clientId?: string; now?: number } = {},
): Promise<RefreshResult> {
  const fetchFn = opts.fetchFn ?? (globalThis.fetch as FetchLike);
  const now = opts.now ?? Date.now();
  const clientId = opts.clientId ?? CLAUDE_OAUTH_CLIENT_ID;

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
  }).toString();

  let res: Response;
  try {
    res = await fetchFn(CLAUDE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body,
    });
  } catch (e) {
    return { ok: false, kind: 'transient', message: `refresh request failed: ${(e as Error).message}` };
  }

  return parseRefreshResponse(res.status, await res.text(), now, refreshToken);
}

/** Best-effort extraction of an OAuth `error` code from a response body. */
function extractOAuthError(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { error?: string };
    return typeof parsed.error === 'string' ? parsed.error : null;
  } catch {
    return null;
  }
}
