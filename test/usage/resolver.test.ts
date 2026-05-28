import { describe, it, expect, vi } from 'vitest';
import { orderProviders, resolveUsage } from '../../src/usage/resolver.js';
import type { UsageProvider } from '../../src/usage/usage-provider.js';
import { createLogger } from '../../src/shared/logger.js';
import type { ProviderName, RawUsage } from '../../src/domain/types.js';

const silent = createLogger({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

function fake(name: ProviderName, opts: { available?: boolean; result?: RawUsage; fail?: boolean }): UsageProvider {
  return {
    name,
    isAvailable: () => opts.available ?? true,
    fetch: async () => {
      if (opts.fail) throw new Error(`${name} failed`);
      return opts.result ?? { _source: name };
    },
  };
}

describe('orderProviders', () => {
  it('orders auto as oauth, cli, cookie', () => {
    const providers = [fake('cookie', {}), fake('cli', {}), fake('oauth', {})];
    expect(orderProviders(providers, 'auto').map((p) => p.name)).toEqual(['oauth', 'cli', 'cookie']);
  });

  it('returns only the chosen provider for a specific method', () => {
    const providers = [fake('cookie', {}), fake('cli', {}), fake('oauth', {})];
    expect(orderProviders(providers, 'cli').map((p) => p.name)).toEqual(['cli']);
  });
});

describe('resolveUsage', () => {
  it('returns the first available provider that succeeds', async () => {
    const providers = [fake('oauth', { result: { _source: 'oauth' } }), fake('cli', {})];
    const raw = await resolveUsage(providers, 'auto', silent);
    expect(raw._source).toBe('oauth');
  });

  it('skips unavailable providers', async () => {
    const providers = [fake('oauth', { available: false }), fake('cli', { result: { _source: 'cli' } })];
    const raw = await resolveUsage(providers, 'auto', silent);
    expect(raw._source).toBe('cli');
  });

  it('falls through when a provider throws', async () => {
    const providers = [fake('oauth', { fail: true }), fake('cli', { result: { _source: 'cli' } })];
    const raw = await resolveUsage(providers, 'auto', silent);
    expect(raw._source).toBe('cli');
  });

  it('throws when all providers fail', async () => {
    const providers = [fake('oauth', { fail: true }), fake('cli', { available: false })];
    await expect(resolveUsage(providers, 'auto', silent)).rejects.toThrow('All auth methods failed');
  });
});
