/** Strips ANSI/OSC escapes and control chars from raw terminal output. */
export function stripAnsi(s: string): string {
  return s
    .replace(/\x1B\[[0-9;?]*[A-Za-z]/g, '') // CSI sequences
    .replace(/\x1B\][^\x07]*(\x07|\x1B\\)/g, '') // OSC sequences
    .replace(/\x1B[()][AB0]/g, '') // charset selection
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); // remaining control chars
}
