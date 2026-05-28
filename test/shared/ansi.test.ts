import { describe, it, expect } from 'vitest';
import { stripAnsi } from '../../src/shared/ansi.js';

describe('stripAnsi', () => {
  it('removes CSI color sequences', () => {
    expect(stripAnsi('\x1B[31mred\x1B[0m')).toBe('red');
  });

  it('removes OSC sequences terminated by BEL', () => {
    expect(stripAnsi('\x1B]0;title\x07text')).toBe('text');
  });

  it('removes control chars but keeps newlines and tabs', () => {
    expect(stripAnsi('a\x00b\nc')).toBe('ab\nc');
  });

  it('leaves plain text untouched', () => {
    expect(stripAnsi('hello')).toBe('hello');
  });
});
