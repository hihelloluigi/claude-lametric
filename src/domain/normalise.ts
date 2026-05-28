import type { RawUsage, Usage } from './types.js';

/**
 * Collapses any usage source shape into { sessionPct, weekPct, resetText }.
 * `five_hour` is the primary window; falls back to `seven_day` when absent.
 * Percentages are rounded to integers (the API returns floats like 36.0).
 * `now` is injectable for deterministic tests.
 */
export function normalise(data: RawUsage, now: number = Date.now()): Usage {
  const fiveHour = data.five_hour;
  const sevenDay = data.seven_day;

  const primary = typeof fiveHour?.utilization === 'number' ? fiveHour : sevenDay;
  const sessionPct = Math.round(primary?.utilization ?? 0);
  const weekPct =
    typeof sevenDay?.utilization === 'number' ? Math.round(sevenDay.utilization) : null;

  // Reset info follows the selected primary window (matches the original behavior).
  let resetText: string | null = primary?.reset_text ?? null;

  const resetsAt = primary?.resets_at;
  if (!resetText && resetsAt) {
    const diffMs = new Date(resetsAt).getTime() - now;
    if (diffMs > 0) {
      const totalMin = Math.floor(diffMs / 60_000);
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      resetText = h > 0 ? `${h}h ${m}m` : `${m}m`;
    } else {
      resetText = 'soon';
    }
  }

  return { sessionPct, weekPct, resetText };
}
