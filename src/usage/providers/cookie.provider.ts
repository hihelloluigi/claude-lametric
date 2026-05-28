import type { RawUsage } from '../../domain/types.js';
import type { UsageProvider } from '../usage-provider.js';
import { readSessionKeyCookie } from '../internal/browser-cookies.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

export class CookieProvider implements UsageProvider {
  readonly name = 'cookie' as const;

  isAvailable(): boolean {
    return true; // determined by attempting the read in fetch()
  }

  async fetch(): Promise<RawUsage> {
    const sessionKey = await readSessionKeyCookie();
    if (!sessionKey) throw new Error('No claude.ai sessionKey cookie found');

    const orgRes = await fetch('https://claude.ai/api/organizations', {
      headers: { Cookie: `sessionKey=${sessionKey}`, 'User-Agent': UA },
    });
    if (!orgRes.ok) throw new Error(`organizations API returned ${orgRes.status}`);
    const orgs = (await orgRes.json()) as Array<{ uuid?: string }> | { uuid?: string };
    const orgId = Array.isArray(orgs) ? orgs[0]?.uuid : orgs?.uuid;
    if (!orgId) throw new Error('Could not determine org ID');

    const usageRes = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
      headers: { Cookie: `sessionKey=${sessionKey}`, 'User-Agent': UA },
    });
    if (!usageRes.ok) throw new Error(`usage API returned ${usageRes.status}`);
    return (await usageRes.json()) as RawUsage;
  }
}
