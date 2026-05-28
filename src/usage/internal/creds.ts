import { readFileSync, existsSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

/** Parses the credentials JSON blob and returns the access token, or null. */
export function tokenFromCredsJson(raw: string): string | null {
  try {
    return (JSON.parse(raw) as { claudeAiOauth?: { accessToken?: string } })?.claudeAiOauth
      ?.accessToken ?? null;
  } catch {
    return null;
  }
}

/**
 * Reads the Claude Code OAuth access token from disk, then the macOS Keychain.
 * Returns null if neither holds a token.
 */
export function readOAuthToken(): string | null {
  const credPath = join(homedir(), '.claude', '.credentials.json');
  if (existsSync(credPath)) {
    const token = tokenFromCredsJson(readFileSync(credPath, 'utf8'));
    if (token) return token;
  }

  if (platform() === 'darwin') {
    const res = spawnSync('security', ['find-generic-password', '-s', 'Claude Code-credentials', '-w'], {
      encoding: 'utf8',
    });
    if (res.status === 0 && res.stdout) {
      const token = tokenFromCredsJson(res.stdout.trim());
      if (token) return token;
    }
  }

  return null;
}
