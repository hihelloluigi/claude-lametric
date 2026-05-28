import type { RawUsage } from '../../domain/types.js';
import type { UsageProvider } from '../usage-provider.js';
import { readOAuthToken } from '../internal/creds.js';

export class OAuthProvider implements UsageProvider {
  readonly name = 'oauth' as const;

  isAvailable(): boolean {
    return readOAuthToken() !== null;
  }

  async fetch(): Promise<RawUsage> {
    const token = readOAuthToken();
    if (!token) throw new Error('No OAuth token available');

    const res = await fetch('https://api.anthropic.com/api/oauth/usage', {
      headers: { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20' },
    });
    if (!res.ok) throw new Error(`OAuth usage API returned ${res.status}`);
    return (await res.json()) as RawUsage;
  }
}
