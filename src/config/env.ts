import type { AuthMethod, Config } from '../domain/types.js';

const AUTH_METHODS: AuthMethod[] = ['auto', 'oauth', 'cookie', 'cli'];
const LOCAL_API_RE = /:\d+\/api\/v2\//;

type Env = Record<string, string | undefined>;

/** Reads and validates configuration. Throws a clear error on bad input. */
export function loadConfig(env: Env = process.env): Config {
  const pushUrl = env.PUSH_URL;
  if (!pushUrl) throw new Error('PUSH_URL is required (set it in .env)');

  const intervalSec = parseInt(env.INTERVAL_SEC ?? '300', 10);
  if (!Number.isInteger(intervalSec) || intervalSec < 1) {
    throw new Error('INTERVAL_SEC must be a positive integer');
  }

  const authMethod = (env.AUTH_METHOD ?? 'auto') as AuthMethod;
  if (!AUTH_METHODS.includes(authMethod)) {
    throw new Error(`AUTH_METHOD must be one of: ${AUTH_METHODS.join(', ')}`);
  }

  const lametricApiKey = env.LAMETRIC_API_KEY || undefined;
  const pushToken = env.PUSH_TOKEN || undefined;

  const singleFrame = /^(true|1)$/i.test(env.SINGLE_FRAME ?? '');

  if (LOCAL_API_RE.test(pushUrl) && !lametricApiKey && !pushToken) {
    throw new Error(
      'Local device PUSH_URL requires LAMETRIC_API_KEY (Basic auth "dev:<key>"). ' +
        'Get it from the LaMetric app → Device → Settings → Device API Key.',
    );
  }

  return { pushUrl, lametricApiKey, pushToken, intervalSec, authMethod, singleFrame };
}
