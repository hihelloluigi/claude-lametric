import { describe, it, expect } from 'vitest';
import { buildFrames } from '../../src/lametric/frame-builder.js';
import { ICON_CLAUDE, ICON_CLOCK, ICON_WEEK } from '../../src/lametric/icons.js';

describe('buildFrames', () => {
  it('always emits a goal frame with the Claude icon', () => {
    const frames = buildFrames({ sessionPct: 34, weekPct: null, resetText: null });
    expect(frames[0]).toEqual({
      icon: ICON_CLAUDE,
      goalData: { start: 0, current: 34, end: 100, unit: '%' },
    });
    expect(frames).toHaveLength(1);
  });

  it('adds a clock frame when resetText is present', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: null, resetText: '2h 14m' });
    expect(frames[1]).toEqual({ icon: ICON_CLOCK, text: '2h 14m' });
  });

  it('adds a week frame when weekPct is present', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: 72, resetText: null });
    expect(frames[1]).toEqual({ icon: ICON_WEEK, text: 'W 72%' });
  });

  it('includes both extra frames when both present', () => {
    const frames = buildFrames({ sessionPct: 10, weekPct: 72, resetText: '5m' });
    expect(frames).toHaveLength(3);
  });
});
