import { describe, it, expect, vi } from 'vitest';
import { Runner } from '../../src/app/runner.js';
import type { UsageProvider } from '../../src/usage/usage-provider.js';
import type { LaMetricClient } from '../../src/lametric/lametric-client.js';
import { createLogger } from '../../src/shared/logger.js';
import type { Config } from '../../src/domain/types.js';

const config: Config = { pushUrl: 'http://d/api/v2/x', lametricApiKey: 'K', intervalSec: 60, authMethod: 'auto' };
const silent = createLogger({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('Runner.tick', () => {
  it('fetches, normalizes, and pushes once', async () => {
    const provider: UsageProvider = {
      name: 'oauth',
      isAvailable: () => true,
      fetch: async () => ({ five_hour: { utilization: 40 } }),
    };
    const client: LaMetricClient = { push: vi.fn(async () => {}) };
    const runner = new Runner({ config, providers: [provider], client, logger: silent });

    await runner.tick();

    expect(client.push).toHaveBeenCalledOnce();
  });

  it('pushes only one frame when SINGLE_FRAME is configured', async () => {
    const provider: UsageProvider = {
      name: 'oauth',
      isAvailable: () => true,
      fetch: async () => ({ five_hour: { utilization: 40, reset_text: '2h' } }),
    };
    const push = vi.fn(async () => {});
    const client: LaMetricClient = { push };
    const runner = new Runner({
      config: { ...config, singleFrame: true },
      providers: [provider],
      client,
      logger: silent,
    });

    await runner.tick();

    expect(push).toHaveBeenCalledOnce();
    expect((push.mock.calls[0]![0] as unknown[]).length).toBe(1);
  });

  it('skips overlapping ticks while one is in flight', async () => {
    const gate = deferred<void>();
    const provider: UsageProvider = {
      name: 'oauth',
      isAvailable: () => true,
      fetch: async () => {
        await gate.promise;
        return { five_hour: { utilization: 40 } };
      },
    };
    const client: LaMetricClient = { push: vi.fn(async () => {}) };
    const runner = new Runner({ config, providers: [provider], client, logger: silent });

    const first = runner.tick();
    const second = runner.tick(); // should no-op
    gate.resolve();
    await Promise.all([first, second]);

    expect(client.push).toHaveBeenCalledOnce();
  });

  it('swallows errors so the loop survives', async () => {
    const provider: UsageProvider = {
      name: 'oauth',
      isAvailable: () => true,
      fetch: async () => {
        throw new Error('boom');
      },
    };
    const client: LaMetricClient = { push: vi.fn(async () => {}) };
    const runner = new Runner({ config, providers: [provider], client, logger: silent });

    await expect(runner.tick()).resolves.toBeUndefined();
    expect(client.push).not.toHaveBeenCalled();
  });
});
