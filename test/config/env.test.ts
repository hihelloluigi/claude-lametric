import { describe, it, expect } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const base = { PUSH_URL: 'https://cloud/widget', LAMETRIC_API_KEY: 'KEY' };

describe('loadConfig', () => {
  it('parses a valid environment with defaults', () => {
    const cfg = loadConfig(base);
    expect(cfg.pushUrl).toBe('https://cloud/widget');
    expect(cfg.intervalSec).toBe(300);
    expect(cfg.authMethod).toBe('auto');
    expect(cfg.lametricApiKey).toBe('KEY');
  });

  it('throws when PUSH_URL is missing', () => {
    expect(() => loadConfig({})).toThrow('PUSH_URL is required');
  });

  it('rejects an invalid AUTH_METHOD', () => {
    expect(() => loadConfig({ ...base, AUTH_METHOD: 'magic' })).toThrow('AUTH_METHOD');
  });

  it('rejects a non-positive INTERVAL_SEC', () => {
    expect(() => loadConfig({ ...base, INTERVAL_SEC: '0' })).toThrow('INTERVAL_SEC');
  });

  it('parses SINGLE_FRAME (defaulting to false)', () => {
    expect(loadConfig(base).singleFrame).toBe(false);
    expect(loadConfig({ ...base, SINGLE_FRAME: 'true' }).singleFrame).toBe(true);
    expect(loadConfig({ ...base, SINGLE_FRAME: '1' }).singleFrame).toBe(true);
    expect(loadConfig({ ...base, SINGLE_FRAME: 'false' }).singleFrame).toBe(false);
  });

  it('requires a key for a local device URL', () => {
    expect(() =>
      loadConfig({ PUSH_URL: 'http://192.168.2.26:8080/api/v2/widget/update/x/y' }),
    ).toThrow('LAMETRIC_API_KEY');
  });

  it('accepts a local device URL when a key is provided', () => {
    const cfg = loadConfig({
      PUSH_URL: 'http://192.168.2.26:8080/api/v2/widget/update/x/y',
      LAMETRIC_API_KEY: 'KEY',
    });
    expect(cfg.pushUrl).toContain('192.168.2.26');
  });
});
