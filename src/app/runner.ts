import type { Config } from '../domain/types.js';
import type { Logger } from '../shared/logger.js';
import type { UsageProvider } from '../usage/usage-provider.js';
import type { LaMetricClient } from '../lametric/lametric-client.js';
import { resolveUsage } from '../usage/resolver.js';
import { normalise } from '../domain/normalise.js';
import { buildFrames } from '../lametric/frame-builder.js';

interface RunnerDeps {
  config: Config;
  providers: UsageProvider[];
  client: LaMetricClient;
  logger: Logger;
}

/** Orchestrates one fetch→normalise→build→push cycle and the interval loop. */
export class Runner {
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly deps: RunnerDeps) {}

  async tick(): Promise<void> {
    if (this.running) {
      this.deps.logger.warn('runner', 'previous tick still running — skipping');
      return;
    }
    this.running = true;
    try {
      const { config, providers, client, logger } = this.deps;
      const raw = await resolveUsage(providers, config.authMethod, logger);
      const usage = normalise(raw);
      logger.info(
        'usage',
        `session ${usage.sessionPct}% | reset ${usage.resetText ?? 'N/A'}`,
      );
      await client.push(buildFrames(usage, { singleFrame: config.singleFrame }));
    } catch (e) {
      this.deps.logger.error('error', (e as Error).message);
    } finally {
      this.running = false;
    }
  }

  start(): void {
    const { intervalSec } = this.deps.config;
    this.deps.logger.info('app', `claude-lametric starting (push every ${intervalSec}s)`);
    void this.tick();
    this.timer = setInterval(() => void this.tick(), intervalSec * 1000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
