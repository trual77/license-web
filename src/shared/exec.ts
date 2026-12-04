import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, constants } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { env } from './env';

const execFileAsync = promisify(execFile);

const KEYGEN_TIMEOUT_MS = 10_000;
const KEYGEN_MAX_BUFFER = 1024 * 1024; // 1 МБ на stdout/stderr

/** Проверяем, что бинарник существует и исполняем. */
async function isKeygenAvailable(): Promise<boolean> {
  if (!env.keygenPath) return false;
  try {
    // F_OK — существует; X_OK — исполняем (актуально для POSIX).
    await access(env.keygenPath, constants.F_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Детерминированно получаем hex-строку нужной длины из seed. */
function hexFromSeed(seed: string, hexLength: number): string {
  const chunks: string[] = [];
  let counter = 0;
  let total = 0;

  while (total < hexLength) {
    const hash = createHash('sha256')
      .update(seed)
      .update(`:${counter}`)
      .digest('hex');
    chunks.push(hash);
    total += hash.length;
    counter += 1;
  }

  return chunks.join('').slice(0, hexLength).toUpperCase();
}

/** Группируем hex-строку по размерам из массива групп. */
function groupHex(hex: string, groups: number[]): string {
  let offset = 0;
  return groups
    .map((size) => {
      const part = hex.slice(offset, offset + size);
      offset += size;
      return part;
    })
    .join('-');
}

function generateLicense(seed: string): string {
  // 6 групп по 4 = 24 hex-символа
  return groupHex(hexFromSeed(`license: ${seed}`, 24), [4, 4, 4, 4, 4, 4]);
}

function generateKey(seed: string): string {
  // 5 + 4*4 = 21 hex-символ
  return groupHex(hexFromSeed(`key: ${seed}`, 21), [5, 4, 4, 4, 4]);
}

function fallbackGenerate(args: string[]): string {
  const [kind, seed] = args;
  if (!seed) {
    throw new Error(`keygen failed: missing seed for "${kind}"`);
  }

  switch (kind) {
    case 'license':
      return `license: ${generateLicense(seed)}`;
    case 'key':
      return `key: ${generateKey(seed)}`;
    default:
      throw new Error(`keygen failed: unknown mode "${kind}"`);
  }
}

export async function runKeygen(args: string[]): Promise<string> {
  if (!(await isKeygenAvailable())) {
    return fallbackGenerate(args);
  }

  try {
    const { stdout } = await execFileAsync(env.keygenPath, args, {
      timeout: KEYGEN_TIMEOUT_MS,
      maxBuffer: KEYGEN_MAX_BUFFER,
    });
    return stdout.trim();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`keygen failed: ${message}`);
  }
}
