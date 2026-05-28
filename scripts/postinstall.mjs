#!/usr/bin/env node
/**
 * postinstall: ensure node-pty's prebuilt `spawn-helper` is executable.
 *
 * Some npm/tar extractions drop the execute bit on node-pty's prebuilt
 * spawn-helper, which makes posix_spawnp fail at runtime ("posix_spawnp failed").
 * This restores +x on whatever prebuild exists. Best-effort and non-fatal.
 */
import { readdirSync, chmodSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const prebuilds = join(root, 'node_modules', 'node-pty', 'prebuilds');

try {
  if (!existsSync(prebuilds)) process.exit(0);
  for (const platform of readdirSync(prebuilds)) {
    const helper = join(prebuilds, platform, 'spawn-helper');
    if (existsSync(helper)) {
      chmodSync(helper, 0o755);
      console.log(`[postinstall] chmod +x ${helper}`);
    }
  }
} catch (e) {
  console.warn(`[postinstall] could not fix spawn-helper perms: ${e.message}`);
}
