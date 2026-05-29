import { describe, it, expect } from 'vitest';
import { buildFrames } from '../../src/lametric/frame-builder.js';
import { ICON_CLAUDE, ICON_CLOCK } from '../../src/lametric/icons.js';

describe('buildFrames', () => {
  it('always emits a goal frame with the Claude icon, shown with a duration', () => {
    const frames = buildFrames({ sessionPct: 34, weekPct: null, resetText: null });
    expect(frames).toHaveLength(1);
    const goal = frames[0]!;
    expect(goal).toMatchObject({
      icon: ICON_CLAUDE,
      goalData: { start: 0, current: 34, end: 100, unit: '%' },
    });
    expect(goal.duration).toBeGreaterThan(0);
  });

  it('adds a reset frame that is shown for less time than the session frame', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: null, resetText: '2h 14m' });
    expect(frames).toHaveLength(2);
    expect(frames[1]).toMatchObject({ icon: ICON_CLOCK, text: '2h 14m' });
    // the session % should linger longer than the reset window
    expect(frames[1]!.duration!).toBeLessThan(frames[0]!.duration!);
  });

  it('never exceeds the LaMetric 10s per-frame duration cap', () => {
    // My Data DIY rejects any duration over 10000ms ("Not fit conditions").
    const frames = buildFrames({ sessionPct: 50, weekPct: null, resetText: '1h 5m' });
    for (const frame of frames) {
      if (frame.duration !== undefined) expect(frame.duration).toBeLessThanOrEqual(10_000);
    }
  });

  it('emits only the session frame in single-frame mode, even with a reset', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: null, resetText: '2h 14m' }, { singleFrame: true });
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({ icon: ICON_CLAUDE, goalData: { current: 10 } });
  });

  it('omits the weekly-usage frame even when weekPct is present', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: 72, resetText: '5m' });
    expect(frames).toHaveLength(2);
    expect(frames.some((f) => f.text?.startsWith('W '))).toBe(false);
  });
});
