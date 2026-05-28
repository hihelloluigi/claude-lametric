import type { ProviderName, RawUsage } from '../domain/types.js';

/** A strategy for fetching Claude usage. Implementations are interchangeable. */
export interface UsageProvider {
  readonly name: ProviderName;
  /** Cheap check: is this source usable right now? */
  isAvailable(): boolean | Promise<boolean>;
  /** Fetch raw usage, or throw on failure. */
  fetch(): Promise<RawUsage>;
}
