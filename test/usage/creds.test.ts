import { describe, it, expect } from 'vitest';
import { tokenFromCredsJson, credsFromJson } from '../../src/usage/internal/creds.js';

describe('tokenFromCredsJson', () => {
  it('extracts the access token', () => {
    const raw = JSON.stringify({ claudeAiOauth: { accessToken: 'tok-123' } });
    expect(tokenFromCredsJson(raw)).toBe('tok-123');
  });

  it('returns null for missing token', () => {
    expect(tokenFromCredsJson(JSON.stringify({ claudeAiOauth: {} }))).toBeNull();
  });

  it('returns null for invalid JSON', () => {
    expect(tokenFromCredsJson('not json')).toBeNull();
  });
});

describe('credsFromJson', () => {
  it('extracts the full credential', () => {
    const raw = JSON.stringify({
      claudeAiOauth: { accessToken: 'a', refreshToken: 'r', expiresAt: 1700000000000 },
    });
    expect(credsFromJson(raw)).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: 1700000000000 });
  });

  it('returns a null expiresAt when absent', () => {
    const raw = JSON.stringify({ claudeAiOauth: { accessToken: 'a', refreshToken: 'r' } });
    expect(credsFromJson(raw)).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: null });
  });

  it('returns null when the access token is missing', () => {
    expect(credsFromJson(JSON.stringify({ claudeAiOauth: { refreshToken: 'r' } }))).toBeNull();
  });

  it('returns null for invalid JSON', () => {
    expect(credsFromJson('not json')).toBeNull();
  });
});
