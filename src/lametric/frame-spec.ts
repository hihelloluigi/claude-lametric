import type { Frame } from '../domain/types.js';

/**
 * Constraints from the LaMetric "My Data DIY" indicator app spec. Validating
 * locally turns the device's opaque 400 ("Failed to validate ... Not fit
 * conditions") into a precise error before we ever hit the network.
 *
 * Spec: https://help.lametric.com/support/solutions/articles/6000225467-my-data-diy
 */
export const SPEC_URL =
  'https://help.lametric.com/support/solutions/articles/6000225467-my-data-diy';

export const MIN_FRAMES = 1;
export const MAX_FRAMES = 20;
/** `duration` is capped at 10s and works only on non-scrolling frames. */
export const MAX_FRAME_DURATION_MS = 10_000;

/** Caps a frame duration at the device maximum. */
export function clampDuration(ms: number): number {
  return Math.min(ms, MAX_FRAME_DURATION_MS);
}

/** Throws a descriptive error if `frames` violate the My Data DIY spec. */
export function validateFrames(frames: Frame[]): void {
  if (frames.length < MIN_FRAMES || frames.length > MAX_FRAMES) {
    fail(`expected ${MIN_FRAMES} to ${MAX_FRAMES} frames, got ${frames.length}`);
  }

  frames.forEach((frame, i) => validateFrame(frame, i));
}

function validateFrame(frame: Frame, i: number): void {
  const at = `frame[${i}]`;

  if (frame.icon === undefined && !frame.text && !frame.goalData && !frame.chartData) {
    fail(`${at} is empty — needs at least one of icon, text, goalData, or chartData`);
  }

  if (frame.duration !== undefined) {
    const d = frame.duration;
    if (!Number.isInteger(d)) fail(`${at}.duration must be an integer (ms), got ${d}`);
    if (d <= 0) fail(`${at}.duration must be a positive number of ms, got ${d}`);
    if (d > MAX_FRAME_DURATION_MS) {
      fail(`${at}.duration ${d}ms exceeds the ${MAX_FRAME_DURATION_MS}ms (10s) maximum`);
    }
  }

  if (frame.goalData) {
    for (const key of ['start', 'current', 'end'] as const) {
      const v = frame.goalData[key];
      if (!Number.isInteger(v)) fail(`${at}.goalData.${key} must be an integer, got ${v}`);
    }
    if (typeof frame.goalData.unit !== 'string') fail(`${at}.goalData.unit must be a string`);
  }

  if (frame.chartData) {
    if (!frame.chartData.every((v) => Number.isInteger(v))) {
      fail(`${at}.chartData must be an array of integers`);
    }
  }
}

function fail(reason: string): never {
  throw new Error(`Invalid LaMetric frames: ${reason}. See ${SPEC_URL}`);
}
