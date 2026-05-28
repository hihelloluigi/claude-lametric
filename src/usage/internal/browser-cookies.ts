import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

async function readChromeSessionKey(cookiePath: string): Promise<string | null> {
  const initSqlJs = (await import('sql.js')).default;
  const SQL = await initSqlJs();

  const tmp = `/tmp/claude_cookies_${process.pid}_${performance.now()}.db`;
  execSync(`cp "${cookiePath}" "${tmp}"`);
  const db = new SQL.Database(readFileSync(tmp));
  const result = db.exec(
    `SELECT value, encrypted_value FROM cookies WHERE host_key LIKE '%claude.ai%' AND name = 'sessionKey' LIMIT 1`,
  );
  db.close();
  try {
    execSync(`rm "${tmp}"`);
  } catch {
    /* best effort */
  }

  const rows = result[0];
  if (!rows || !rows.values.length) return null;
  const firstRow = rows.values[0];
  const value = (firstRow ? firstRow[0] : null) as string | null;
  // On Linux the value is plaintext; on macOS it is Keychain-encrypted (unsupported).
  if (value && value.startsWith('sk-ant-')) return value;
  return null;
}

async function readFirefoxSessionKey(profilesBase: string): Promise<string | null> {
  const initSqlJs = (await import('sql.js')).default;
  const SQL = await initSqlJs();

  const profiles = readdirSync(profilesBase, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => join(profilesBase, d.name, 'cookies.sqlite'))
    .filter((p) => existsSync(p));

  for (const cookiePath of profiles) {
    const tmp = `/tmp/claude_ff_cookies_${process.pid}_${performance.now()}.db`;
    execSync(`cp "${cookiePath}" "${tmp}"`);
    const db = new SQL.Database(readFileSync(tmp));
    const result = db.exec(
      `SELECT value FROM moz_cookies WHERE host LIKE '%claude.ai%' AND name = 'sessionKey' LIMIT 1`,
    );
    db.close();
    try {
      execSync(`rm "${tmp}"`);
    } catch {
      /* best effort */
    }
    if (result.length && result[0] && result[0].values.length) {
      const rows = result[0];
      const firstRow = rows.values[0];
      const value = (firstRow ? firstRow[0] : null) as string | null;
      if (value && value.startsWith('sk-ant-')) return value;
    }
  }
  return null;
}

/** Finds the claude.ai sessionKey cookie from Chrome then Firefox stores. */
export async function readSessionKeyCookie(): Promise<string | null> {
  const os = platform();

  const chromePaths =
    os === 'darwin'
      ? [
          join(homedir(), 'Library/Application Support/Google/Chrome/Default/Cookies'),
          join(homedir(), 'Library/Application Support/Brave Browser/Default/Cookies'),
          join(homedir(), 'Library/Application Support/Microsoft Edge/Default/Cookies'),
        ]
      : os === 'linux'
        ? [
            join(homedir(), '.config/google-chrome/Default/Cookies'),
            join(homedir(), '.config/chromium/Default/Cookies'),
            join(homedir(), '.config/BraveSoftware/Brave-Browser/Default/Cookies'),
          ]
        : [];

  for (const cookiePath of chromePaths) {
    if (!existsSync(cookiePath)) continue;
    try {
      const key = await readChromeSessionKey(cookiePath);
      if (key) return key;
    } catch {
      /* try next store */
    }
  }

  const ffBase =
    os === 'darwin'
      ? join(homedir(), 'Library/Application Support/Firefox/Profiles')
      : join(homedir(), '.mozilla/firefox');

  if (existsSync(ffBase)) {
    try {
      const key = await readFirefoxSessionKey(ffBase);
      if (key) return key;
    } catch {
      /* fall through */
    }
  }

  return null;
}
