import type { RawUsage } from '../../domain/types.js';
import type { UsageProvider } from '../usage-provider.js';
import { readOAuthCreds } from '../internal/creds.js';
import {
  refreshOAuthToken,
  isTokenStale,
  freshestCreds,
  type OAuthCreds,
  type RefreshResult,
} from '../internal/oauth-refresh.js';

const USAGE_ENDPOINT = 'https://api.anthropic.com/api/oauth/usage';

interface OAuthProviderDeps {
  /** Reads the on-disk / Keychain credential. */
  readCreds?: () => OAuthCreds | null;
  /** Exchanges a refresh token for a fresh credential. */
  refresh?: (refreshToken: string) => Promise<RefreshResult>;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
}

/**
 * Reads Claude usage via the OAuth usage API, keeping its own access token
 * fresh. The on-disk token is short-lived; rather than fail when it lapses, we
 * refresh it from the (long-lived) refresh token — but only when needed.
 *
 * Token lifecycle, designed to minimise calls to the auth endpoint:
 *  - Re-read the Keychain each tick and prefer whichever valid token is freshest
 *    (Claude Code may have refreshed it) over our in-process cache.
 *  - Refresh proactively only when the chosen token is stale (within the expiry
 *    buffer), and reactively at most once if the usage API still 401s.
 *  - A terminal refresh failure (`invalid_grant`) throws and does not retry —
 *    the resolver falls through and the user is told to re-authenticate.
 *  - The refreshed token lives in-process only; we never overwrite Claude Code's
 *    own Keychain credential, so we don't contend over refresh-token rotation.
 */
export class OAuthProvider implements UsageProvider {
  readonly name = 'oauth' as const;

  private readonly readCreds: () => OAuthCreds | null;
  private readonly refresh: (refreshToken: string) => Promise<RefreshResult>;
  private readonly doFetch: (url: string, init?: RequestInit) => Promise<Response>;
  private readonly now: () => number;
  private cached: OAuthCreds | null = null;

  constructor(deps: OAuthProviderDeps = {}) {
    this.readCreds = deps.readCreds ?? readOAuthCreds;
    this.refresh = deps.refresh ?? ((rt) => refreshOAuthToken(rt));
    this.doFetch = deps.fetch ?? ((url, init) => fetch(url, init));
    this.now = deps.now ?? (() => Date.now());
  }

  isAvailable(): boolean {
    return this.cached !== null || this.readCreds() !== null;
  }

  async fetch(): Promise<RawUsage> {
    let creds = freshestCreds(this.readCreds(), this.cached);
    if (!creds?.accessToken) throw new Error('No OAuth token available');

    let refreshed = false;
    if (isTokenStale(creds.expiresAt, this.now())) {
      const next = await this.tryRefresh(creds);
      if (next) {
        creds = next;
        refreshed = true;
      } else if (isHardExpired(creds, this.now())) {
        // No usable token and refresh didn't help — give up this tick.
        throw new Error('OAuth token expired and refresh failed');
      }
    }

    let res = await this.callUsage(creds.accessToken);

    // A 401 on a token we believed valid means it was revoked/rotated. Refresh
    // once more — unless we already minted this one this tick.
    if (res.status === 401 && !refreshed && creds.refreshToken) {
      const next = await this.tryRefresh(creds);
      if (next) {
        creds = next;
        res = await this.callUsage(creds.accessToken);
      }
    }

    if (!res.ok) throw new Error(`OAuth usage API returned ${res.status}`);
    return (await res.json()) as RawUsage;
  }

  /** Refreshes and caches on success; throws on terminal failure; null on transient. */
  private async tryRefresh(creds: OAuthCreds): Promise<OAuthCreds | null> {
    if (!creds.refreshToken) return null;
    const result = await this.refresh(creds.refreshToken);
    if (result.ok) {
      this.cached = result.creds;
      return result.creds;
    }
    if (result.kind === 'terminal') throw new Error(`OAuth refresh failed: ${result.message}`);
    return null; // transient — caller decides whether the existing token is still usable
  }

  private callUsage(token: string): Promise<Response> {
    return this.doFetch(USAGE_ENDPOINT, {
      headers: { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20' },
    });
  }
}

function isHardExpired(creds: OAuthCreds, now: number): boolean {
  return creds.expiresAt !== null && now >= creds.expiresAt;
}
