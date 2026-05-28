import { describe, it, expect } from 'vitest';
import { tokenFromCredsJson } from '../../src/usage/internal/creds.js';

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
