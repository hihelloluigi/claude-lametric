import { describe, it, expect } from 'vitest';
import { parseCliOutput } from '../../src/usage/internal/cli-parser.js';

describe('parseCliOutput', () => {
  it('extracts session %, week %, and reset text from compacted output', () => {
    const text = 'Current session 37% used Resets 11:30pm (Europe/Rome) Current week 71% used';
    const raw = parseCliOutput(text);
    expect(raw.five_hour?.utilization).toBe(37);
    expect(raw.five_hour?.reset_text).toBe('11:30pm');
    expect(raw.seven_day?.utilization).toBe(71);
    expect(raw._source).toBe('cli');
  });

  it('returns null seven_day when no week line is present', () => {
    const raw = parseCliOutput('Current session 5% used Resets 1:00am (UTC)');
    expect(raw.seven_day).toBeNull();
  });

  it('throws when no session line is found', () => {
    expect(() => parseCliOutput('nothing useful here')).toThrow('Could not parse');
  });
});
