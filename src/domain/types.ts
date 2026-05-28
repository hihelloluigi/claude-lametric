export type AuthMethod = 'auto' | 'oauth' | 'cookie' | 'cli';
export type ProviderName = 'oauth' | 'cookie' | 'cli';

/** Shape returned by any usage source before normalization. */
export interface RawUsage {
  five_hour?: {
    utilization?: number;
    resets_at?: string | null;
    reset_text?: string | null;
  };
  seven_day?: { utilization?: number } | null;
  _source?: string;
}

/** Normalized usage ready for display. */
export interface Usage {
  sessionPct: number;
  weekPct: number | null;
  resetText: string | null;
}

/** A single LaMetric frame. */
export interface Frame {
  icon?: string;
  text?: string;
  goalData?: { start: number; current: number; end: number; unit: string };
}

export interface Config {
  pushUrl: string;
  lametricApiKey?: string;
  pushToken?: string;
  intervalSec: number;
  authMethod: AuthMethod;
}
