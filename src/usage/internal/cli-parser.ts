import type { RawUsage } from '../../domain/types.js';

/**
 * Parses the `/usage` TUI panel. The CLI positions text with cursor moves
 * rather than spaces, so after stripping ANSI the words run together
 * ("37%used"). We match against a whitespace-stripped copy.
 */
export function parseCliOutput(text: string): RawUsage {
  const compact = text.replace(/\s+/g, '');
  const session = compact.match(/Currentsession.*?(\d+)%used/i);
  const week = compact.match(/Currentweek.*?(\d+)%used/i);
  const reset = compact.match(/Currentsession.*?Resets(.+?)\(/i);

  if (!session) throw new Error('Could not parse CLI /usage output');

  // noUncheckedIndexedAccess: groups are guaranteed to exist when match()
  // succeeds, so non-null assertions are safe here.
  const sessionPct = parseInt(session[1]!, 10);
  const resetText = reset ? reset[1]!.trim() : null;

  return {
    five_hour: {
      utilization: sessionPct,
      resets_at: null,
      reset_text: resetText,
    },
    seven_day: week ? { utilization: parseInt(week[1]!, 10) } : null,
    _source: 'cli',
  };
}
