import path from 'node:path';

const ROOT = process.cwd();
const IS_WINDOWS = process.platform === 'win32';

function readString(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw === undefined || raw === '' ? fallback : raw;
}

function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`Env ${name} must be an integer, got: "${raw}"`);
  }
  return n;
}

function resolvePath(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(ROOT, p);
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',

  dbPath: resolvePath(readString('DB_PATH', './data/license.db')),
  keygenPath: resolvePath(
    readString('KEYGEN_PATH', `./keygen/${IS_WINDOWS ? 'keygen.exe' : 'keygen'}`)
  ),
  sessionMaxAgeSeconds: readInt('SESSION_MAX_AGE_SECONDS', 7 * 24 * 60 * 60),
  logsDir: resolvePath(readString('LOGS_DIR', './logs')),

  /**
   * Токен для `Authorization` в POST /api/keygen.
   * Пустая строка = не задан → все запросы отклоняются (fail-closed).
   */
  authToken: readString('AUTH_TOKEN', ''),
} as const;

export type Env = typeof env;