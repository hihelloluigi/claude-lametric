#!/usr/bin/env node
import * as dotenv from 'dotenv';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/shared/logger.js';
import { HttpLaMetricClient } from '../src/lametric/lametric-client.js';
import { OAuthProvider } from '../src/usage/providers/oauth.provider.js';
import { CookieProvider } from '../src/usage/providers/cookie.provider.js';
import { CliProvider } from '../src/usage/providers/cli.provider.js';
import { Runner } from '../src/app/runner.js';

dotenv.config();

const logger = createLogger();

try {
  const config = loadConfig(process.env);
  const client = new HttpLaMetricClient(config, { fetch, logger });
  const providers = [new OAuthProvider(), new CookieProvider(), new CliProvider()];
  const runner = new Runner({ config, providers, client, logger });

  const shutdown = () => {
    logger.info('app', 'shutting down');
    runner.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  runner.start();
} catch (e) {
  logger.error('fatal', (e as Error).message);
  process.exit(1);
}
