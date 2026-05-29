import { describe, it, expect, vi } from 'vitest';
import { LaMetricClient } from '../../src/lametric/lametric-client.js';
import { createLogger } from '../../src/shared/logger.js';

const silentLogger = createLogger({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });
const frames = [{ text: 'hi' }];

function okResponse() {
  return { ok: true, status: 200, text: async () => '' } as Response;
}

describe('LaMetricClient', () => {
  it('sends Basic auth for a local device key', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    const client = new LaMetricClient(
      { pushUrl: 'http://d/api/v2/widget/update/x/y', lametricApiKey: 'KEY', intervalSec: 60, authMethod: 'auto' },
      { fetch: fetchMock, logger: silentLogger },
    );

    await client.push(frames);

    const expected = 'Basic ' + Buffer.from('dev:KEY').toString('base64');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe(expected);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ frames });
  });

  it('sends X-Access-Token when a push token is set', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    const client = new LaMetricClient(
      { pushUrl: 'https://cloud/x', pushToken: 'TOK', intervalSec: 60, authMethod: 'auto' },
      { fetch: fetchMock, logger: silentLogger },
    );

    await client.push(frames);

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['X-Access-Token']).toBe('TOK');
  });

  it('validates frames against the DIY spec before sending, without calling fetch', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    const client = new LaMetricClient(
      { pushUrl: 'http://d/api/v2/x', lametricApiKey: 'KEY', intervalSec: 60, authMethod: 'auto' },
      { fetch: fetchMock, logger: silentLogger },
    );

    await expect(client.push([{ text: 'too long', duration: 30_000 }])).rejects.toThrow(/duration/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws with status and body on a non-ok response', async () => {
    const fetchMock = vi.fn(
      async () => ({ ok: false, status: 401, text: async () => 'Authorization is required' }) as Response,
    );
    const client = new LaMetricClient(
      { pushUrl: 'http://d/api/v2/x', lametricApiKey: 'KEY', intervalSec: 60, authMethod: 'auto' },
      { fetch: fetchMock, logger: silentLogger },
    );

    await expect(client.push(frames)).rejects.toThrow('401: Authorization is required');
  });
});
