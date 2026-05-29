import { describe, it, expect } from 'vitest';
import type { Frame } from '../../src/domain/types.js';
import {
  clampDuration,
  validateFrames,
  MAX_FRAMES,
  MAX_FRAME_DURATION_MS,
} from '../../src/lametric/frame-spec.js';

const goal = (): Frame => ({ icon: '1', goalData: { start: 0, current: 5, end: 100, unit: '%' } });
const textFrame = (over: Partial<Frame> = {}): Frame => ({ icon: '1', text: 'hi', ...over });

describe('clampDuration', () => {
  it('caps a value above the 10s maximum', () => {
    expect(clampDuration(30_000)).toBe(MAX_FRAME_DURATION_MS);
  });

  it('leaves a value within the limit untouched', () => {
    expect(clampDuration(3000)).toBe(3000);
  });
});

describe('validateFrames', () => {
  it('accepts a valid frame set', () => {
    expect(() => validateFrames([goal(), textFrame({ duration: 3000 })])).not.toThrow();
  });

  it('rejects an empty frame set', () => {
    expect(() => validateFrames([])).toThrow(/1 to 20|at least one/i);
  });

  it('rejects more than 20 frames', () => {
    const frames = Array.from({ length: MAX_FRAMES + 1 }, () => goal());
    expect(() => validateFrames(frames)).toThrow(/20/);
  });

  it('rejects a duration above the 10s cap', () => {
    expect(() => validateFrames([textFrame({ duration: MAX_FRAME_DURATION_MS + 1 })])).toThrow(
      /duration|10000|10 ?s/i,
    );
  });

  it('rejects a non-integer duration', () => {
    expect(() => validateFrames([textFrame({ duration: 1500.5 })])).toThrow(/integer/i);
  });

  it('rejects a non-positive duration', () => {
    expect(() => validateFrames([textFrame({ duration: 0 })])).toThrow(/duration/i);
  });

  it('rejects goalData with a non-integer value', () => {
    expect(() =>
      validateFrames([{ icon: '1', goalData: { start: 0, current: 5.5, end: 100, unit: '%' } }]),
    ).toThrow(/goalData|integer/i);
  });

  it('rejects chartData containing a non-integer', () => {
    expect(() => validateFrames([{ chartData: [1, 2, 3.5] }])).toThrow(/chartData|integer/i);
  });

  it('rejects an empty frame with no renderable content', () => {
    expect(() => validateFrames([{ duration: 1000 }])).toThrow(/icon|text|goalData|chartData|empty/i);
  });

  it('includes the spec link in the error message', () => {
    expect(() => validateFrames([])).toThrow(/help\.lametric\.com/);
  });
});
