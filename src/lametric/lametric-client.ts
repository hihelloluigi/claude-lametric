import type { Config, Frame } from '../domain/types.js';
import type { Logger } from '../shared/logger.js';
import { validateFrames } from './frame-spec.js';

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export interface LaMetricClient {
  push(frames: Frame[]): Promise<void>;
}

interface Deps {
  fetch: FetchFn;
  logger: Logger;
}

/**
 * Pushes frames to a LaMetric device.
 *  - Local device API → HTTP Basic auth ("dev:<api key>").
 *  - Legacy cloud push with a separate token → X-Access-Token header.
 * The widget ID in the URL is NOT a credential.
 */
export class HttpLaMetricClient implements LaMetricClient {
  constructor(
    private readonly config: Config,
    private readonly deps: Deps,
  ) {}

  async push(frames: Frame[]): Promise<void> {
    // Fail fast with a precise message instead of the device's opaque 400.
    validateFrames(frames);

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    };

    if (this.config.lametricApiKey) {
      const basic = Buffer.from(`dev:${this.config.lametricApiKey}`).toString('base64');
      headers.Authorization = `Basic ${basic}`;
    }
    if (this.config.pushToken) {
      headers['X-Access-Token'] = this.config.pushToken;
    }

    const res = await this.deps.fetch(this.config.pushUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ frames }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Push URL returned ${res.status}: ${text}`);
    }

    this.deps.logger.info('push', '✓ Sent frames to LaMetric');
  }
}

// Constructor alias so tests and callers can use `new LaMetricClient(...)`.
export const LaMetricClient = HttpLaMetricClient;
