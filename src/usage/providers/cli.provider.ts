import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { RawUsage } from '../../domain/types.js';
import type { UsageProvider } from '../usage-provider.js';
import { stripAnsi } from '../../shared/ansi.js';
import { parseCliOutput } from '../internal/cli-parser.js';

/** Finds the claude executable (PTY needs a resolvable path). */
function resolveClaudeBin(): string | null {
  const dirs = (process.env.PATH || '').split(':');
  dirs.push(join(homedir(), '.local', 'bin'));
  for (const dir of dirs) {
    if (!dir) continue;
    const candidate = join(dir, 'claude');
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export class CliProvider implements UsageProvider {
  readonly name = 'cli' as const;

  isAvailable(): boolean {
    return resolveClaudeBin() !== null;
  }

  async fetch(): Promise<RawUsage> {
    const pty = await import('node-pty').catch(() => {
      throw new Error('node-pty not available (run `npm install`)');
    });
    const spawn = pty.spawn ?? (pty as unknown as { default?: typeof pty }).default?.spawn;
    if (!spawn) throw new Error('node-pty spawn unavailable');

    const bin = resolveClaudeBin();
    if (!bin) throw new Error('claude CLI not found on PATH');

    const term = spawn(bin, ['--allowed-tools', ''], {
      name: 'xterm-256color',
      cols: 100,
      rows: 40,
      env: process.env,
      cwd: homedir(),
    });

    return await new Promise<RawUsage>((resolve, reject) => {
      let buf = '';
      let sent = false;
      let done = false;

      const finish = (err: Error | null, val?: RawUsage) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        clearInterval(poll);
        try {
          term.write('\x03');
        } catch {
          /* ignore */
        }
        try {
          term.kill();
        } catch {
          /* ignore */
        }
        if (err) reject(err);
        else resolve(val as RawUsage);
      };

      term.onData((d: string) => {
        buf += d;
        const clean = stripAnsi(buf);
        if (/trust the files|Do you want to proceed|❯ 1\.\s*Yes/i.test(clean)) term.write('\r');
        if (!sent && /❯|Try "/.test(clean)) {
          sent = true;
          setTimeout(() => {
            buf = '';
            term.write('/usage\r');
          }, 800);
        }
      });

      const poll = setInterval(() => {
        if (!sent) return;
        const clean = stripAnsi(buf);
        if (/Current\s*session/i.test(clean) && /%\s*used/i.test(clean)) {
          try {
            finish(null, parseCliOutput(clean));
          } catch {
            /* keep waiting */
          }
        }
      }, 500);

      term.onExit(() => {
        try {
          finish(null, parseCliOutput(stripAnsi(buf)));
        } catch {
          finish(new Error('claude CLI exited without parseable usage'));
        }
      });

      const timer = setTimeout(() => {
        try {
          finish(null, parseCliOutput(stripAnsi(buf)));
        } catch {
          finish(new Error('CLI /usage timed out'));
        }
      }, 25_000);
    });
  }
}
