import { describe, it, expect, vi } from 'vitest';
import { createLogger } from '../../src/shared/logger.js';

describe('createLogger', () => {
  it('prefixes messages with the tag', () => {
    const spy = vi.fn();
    const logger = createLogger({ info: spy, warn: spy, error: spy });
    logger.info('push', 'sent frames');
    expect(spy).toHaveBeenCalledWith('[push] sent frames');
  });

  it('routes warn and error to their sinks', () => {
    const warn = vi.fn();
    const error = vi.fn();
    const logger = createLogger({ info: vi.fn(), warn, error });
    logger.warn('cli', 'failed');
    logger.error('error', 'boom');
    expect(warn).toHaveBeenCalledWith('[cli] failed');
    expect(error).toHaveBeenCalledWith('[error] boom');
  });
});
