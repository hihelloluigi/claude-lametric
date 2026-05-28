import type { Frame, Usage } from '../domain/types.js';
import { ICON_CLAUDE, ICON_CLOCK, ICON_WEEK } from './icons.js';

/**
 * Builds the My Data DIY `frames` array:
 *   Frame 1 — session usage as a goal progress bar, branded with the Claude icon
 *   Frame 2 — reset countdown (if known)
 *   Frame 3 — weekly usage (if known)
 */
export function buildFrames({ sessionPct, weekPct, resetText }: Usage): Frame[] {
  const frames: Frame[] = [
    { icon: ICON_CLAUDE, goalData: { start: 0, current: sessionPct, end: 100, unit: '%' } },
  ];

  if (resetText) frames.push({ icon: ICON_CLOCK, text: resetText });
  if (weekPct !== null) frames.push({ icon: ICON_WEEK, text: `W ${weekPct}%` });

  return frames;
}
