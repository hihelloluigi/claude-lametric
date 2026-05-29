import { readFileSync, existsSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import type { OAuthCreds } from './oauth-refresh.js';

/** Parses the credentials JSON blob and returns the access token, or null. */
export function tokenFromCredsJson(raw: string): string | null {
  try {
    return (JSON.parse(raw) as { claudeAiOauth?: { accessToken?: string } })?.claudeAiOauth
      ?.accessToken ?? null;
  } catch {
    return null;
  }
}

/** Parses the credentials JSON blob into a full {@link OAuthCreds}, or null. */
export function credsFromJson(raw: string): OAuthCreds | null {
  try {
    const oauth = (
      JSON.parse(raw) as {
        claudeAiOauth?: { accessToken?: string; refreshToken?: string; expiresAt?: number };
      }
    )?.claudeAiOauth;
    if (!oauth?.accessToken) return null;
    return {
      accessToken: oauth.accessToken,
      refreshToken: oauth.refreshToken ?? '',
      expiresAt: oauth.expiresAt ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the raw Claude Code credentials JSON from disk, then the macOS Keychain.
 * Returns the first blob that parses to a credential, or null.
 */
function readRawCredsJson(): string | null {
  const credPath = join(homedir(), '.claude', '.credentials.json');
  if (existsSync(credPath)) {
    const raw = readFileSync(credPath, 'utf8');
    if (credsFromJson(raw)) return raw;
  }

  if (platform() === 'darwin') {
    const res = spawnSync('security', ['find-generic-password', '-s', 'Claude Code-credentials', '-w'], {
      encoding: 'utf8',
    });
    if (res.status === 0 && res.stdout) {
      const raw = res.stdout.trim();
      if (credsFromJson(raw)) return raw;
    }
  }

  return null;
}

/**
 * Reads the Claude Code OAuth access token from disk, then the macOS Keychain.
 * Returns null if neither holds a token.
 */
export function readOAuthToken(): string | null {
  const raw = readRawCredsJson();
  return raw === null ? null : tokenFromCredsJson(raw);
}

/**
 * Reads the full Claude Code OAuth credential (token + refresh token + expiry)
 * from disk, then the macOS Keychain. Returns null if neither holds one.
 */
export function readOAuthCreds(): OAuthCreds | null {
  const raw = readRawCredsJson();
  return raw === null ? null : credsFromJson(raw);
}
