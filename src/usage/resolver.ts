import type { AuthMethod, ProviderName, RawUsage } from '../domain/types.js';
import type { Logger } from '../shared/logger.js';
import type { UsageProvider } from './usage-provider.js';

const AUTO_ORDER: ProviderName[] = ['oauth', 'cli', 'cookie'];

/** Returns the providers to try, in priority order, for the given method. */
export function orderProviders(providers: UsageProvider[], method: AuthMethod): UsageProvider[] {
  const order = method === 'auto' ? AUTO_ORDER : [method];
  return order
    .map((name) => providers.find((p) => p.name === name))
    .filter((p): p is UsageProvider => p !== undefined);
}

/** Tries each provider in order; returns the first success, or throws. */
export async function resolveUsage(
  providers: UsageProvider[],
  method: AuthMethod,
  logger: Logger,
): Promise<RawUsage> {
  for (const provider of orderProviders(providers, method)) {
    try {
      if (!(await provider.isAvailable())) continue;
      return await provider.fetch();
    } catch (e) {
      logger.warn(provider.name, `failed: ${(e as Error).message}`);
    }
  }
  throw new Error('All auth methods failed. Check your setup.');
}
