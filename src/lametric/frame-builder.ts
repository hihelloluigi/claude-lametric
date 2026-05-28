import type { Frame, Usage } from '../domain/types.js';
import { ICON_CLAUDE, ICON_CLOCK } from './icons.js';

// How long each frame stays on screen, in milliseconds. The device adds ~2s of
// transition/timer overhead on top. The session % lingers; the reset window flashes by.
const SESSION_FRAME_MS = 8000;
const RESET_FRAME_MS = 3000;

/**
 * Builds the My Data DIY `frames` array:
 *   Frame 1 — session usage as a goal progress bar (shown longer), Claude icon
 *   Frame 2 — reset countdown (shown briefly), if known
 *
 * The weekly-usage frame is intentionally omitted for now.
 */
export function buildFrames({ sessionPct, resetText }: Usage): Frame[] {
  const frames: Frame[] = [
    {
      icon: ICON_CLAUDE,
      goalData: { start: 0, current: sessionPct, end: 100, unit: '%' },
      duration: SESSION_FRAME_MS,
    },
  ];

  if (resetText) {
    frames.push({ icon: ICON_CLOCK, text: resetText, duration: RESET_FRAME_MS });
  }

  return frames;
}
