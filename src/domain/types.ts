export type AuthMethod = 'auto' | 'oauth' | 'cookie' | 'cli';
export type ProviderName = 'oauth' | 'cookie' | 'cli';

/** A single usage window (the 5-hour session or the 7-day week). */
export interface UsageWindow {
  utilization?: number;
  resets_at?: string | null;
  reset_text?: string | null;
}

/** Shape returned by any usage source before normalization. */
export interface RawUsage {
  five_hour?: UsageWindow;
  seven_day?: UsageWindow | null;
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
  /** How long the frame stays on screen, in ms (non-scrollable frames only; max 10000). */
  duration?: number;
  goalData?: { start: number; current: number; end: number; unit: string };
  /** Spike-chart frame: integer values, scaled automatically by the device. */
  chartData?: number[];
}

export interface Config {
  pushUrl: string;
  lametricApiKey?: string;
  pushToken?: string;
  intervalSec: number;
  authMethod: AuthMethod;
  /** Push only the session-usage frame (no reset frame), so the device doesn't auto-cycle. */
  singleFrame?: boolean;
}
