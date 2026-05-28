import { describe, it, expect } from 'vitest';
import { normalise } from '../../src/domain/normalise.js';

describe('normalise', () => {
  it('rounds five_hour utilization into sessionPct', () => {
    const u = normalise({ five_hour: { utilization: 36.4 }, seven_day: { utilization: 71.6 } });
    expect(u.sessionPct).toBe(36);
    expect(u.weekPct).toBe(72);
  });

  it('falls back to seven_day when five_hour has no utilization', () => {
    const u = normalise({ five_hour: {}, seven_day: { utilization: 50 } });
    expect(u.sessionPct).toBe(50);
  });

  it('returns null weekPct when seven_day is absent', () => {
    const u = normalise({ five_hour: { utilization: 10 } });
    expect(u.weekPct).toBeNull();
  });

  it('prefers explicit reset_text', () => {
    const u = normalise({ five_hour: { utilization: 10, reset_text: '11:30pm' } });
    expect(u.resetText).toBe('11:30pm');
  });

  it('formats resets_at into "Hh Mm" relative to now', () => {
    const now = 1_000_000;
    const resets_at = new Date(now + (2 * 60 + 14) * 60_000).toISOString();
    const u = normalise({ five_hour: { utilization: 10, resets_at } }, now);
    expect(u.resetText).toBe('2h 14m');
  });

  it('uses "soon" when resets_at is in the past', () => {
    const now = 2_000_000;
    const resets_at = new Date(now - 60_000).toISOString();
    const u = normalise({ five_hour: { utilization: 10, resets_at } }, now);
    expect(u.resetText).toBe('soon');
  });

  it('surfaces reset info from the seven_day window on the five_hour fallback path', () => {
    const u = normalise({ five_hour: {}, seven_day: { utilization: 50, reset_text: 'Mon 9am' } });
    expect(u.sessionPct).toBe(50);
    expect(u.resetText).toBe('Mon 9am');
  });
});
