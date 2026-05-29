import type { Frame, Usage } from '../domain/types.js';
import { ICON_CLAUDE, ICON_CLOCK } from './icons.js';
import { clampDuration } from './frame-spec.js';

// How long each frame stays on screen, in milliseconds. The device adds ~2s of
// transition/timer overhead on top. The session % lingers; the reset window flashes by.
//
// My Data DIY caps `duration` at 10s — anything larger is rejected with
// "Failed to validate key duration -> Not fit conditions". We pin the session
// frame to that maximum; clampDuration is a backstop against a future edit.
// Spec: https://help.lametric.com/support/solutions/articles/6000225467-my-data-diy
const SESSION_FRAME_MS = 10_000;
const RESET_FRAME_MS = 3000;

interface BuildOptions {
  /** Emit only the session frame, so the device shows one static frame (no auto-cycle). */
  singleFrame?: boolean;
}

/**
 * Builds the My Data DIY `frames` array:
 *   Frame 1 — session usage as a goal progress bar (shown longer), Claude icon
 *   Frame 2 — reset countdown (shown briefly), if known and not in single-frame mode
 *
 * The weekly-usage frame is intentionally omitted for now.
 */
export function buildFrames({ sessionPct, resetText }: Usage, opts: BuildOptions = {}): Frame[] {
  const frames: Frame[] = [
    {
      icon: ICON_CLAUDE,
      goalData: { start: 0, current: sessionPct, end: 100, unit: '%' },
      duration: clampDuration(SESSION_FRAME_MS),
    },
  ];

  if (resetText && !opts.singleFrame) {
    frames.push({ icon: ICON_CLOCK, text: resetText, duration: clampDuration(RESET_FRAME_MS) });
  }

  return frames;
}
