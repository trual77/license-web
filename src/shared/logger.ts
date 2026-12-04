/**
 * Структурированный логгер.
 *
 * Пишет JSON Lines в `env.logsDir/YYYY-MM-DD.log`.
 *
 * ВАЖНО:
 *   - НЕ использует `server-only`, чтобы CLI-скрипты могли импортировать.
 *   - Никогда не бросает исключений — сбой логирования не должен
 *     ломать основную операцию.
 *   - В dev дополнительно дублирует в console.log.
 */

import fs from 'node:fs';
import path from 'node:path';
import { env } from './env';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogContext {
  /** Кто выполнил операцию: `admin`, `anonymous`, имя организации. */
  actor?: string;
  /** Произвольные поля: id, name, hash, ip и т.п. */
  meta?: Record<string, unknown>;
  /** Объект ошибки или строка. */
  error?: unknown;
}

interface LogEntry {
  ts: string;
  level: LogLevel;
  action: string;
  actor?: string;
  meta?: Record<string, unknown>;
  error?: string;
}

// Ленивая инициализация папки: logger.ts импортируется из CLI и Next,
// но не должен создавать папки при простом импорте env.ts.
let logsDirReady = false;

function ensureLogsDir(): void {
  if (logsDirReady) return;
  try {
    if (!fs.existsSync(env.logsDir)) {
      fs.mkdirSync(env.logsDir, { recursive: true });
    }
    logsDirReady = true;
  } catch {
    // если создать не удалось — write() ниже тоже тихо упадёт,
    // это не должно ломать приложение
  }
}

function todayFilePath(): string {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  return path.join(env.logsDir, `${date}.log`);
}

function normalizeError(error: unknown): string | undefined {
  if (error === undefined || error === null) return undefined;
  if (error instanceof Error) return error.message;
  return String(error);
}

function writeToFile(entry: LogEntry): void {
  try {
    ensureLogsDir();
    const line = JSON.stringify(entry) + '\n';
    fs.appendFileSync(todayFilePath(), line, { encoding: 'utf8' });
  } catch {
    // глушим: приложение важнее лога
  }
}

function writeToConsole(entry: LogEntry): void {
  const parts = [`[${entry.ts}]`, `[${entry.level.toUpperCase()}]`, entry.action];
  if (entry.actor) parts.push(`actor=${entry.actor}`);
  if (entry.meta && Object.keys(entry.meta).length > 0) {
    parts.push(JSON.stringify(entry.meta));
  }
  if (entry.error) parts.push(`error=${entry.error}`);
  // eslint-disable-next-line no-console
  console.log(parts.join(' '));
}

function write(level: LogLevel, action: string, ctx: LogContext): void {
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    action,
    actor: ctx.actor,
    meta: ctx.meta,
    error: normalizeError(ctx.error),
  };
  writeToFile(entry);

  // В dev — дублируем в консоль; в prod оставляем только файл,
  // чтобы stdout оставался чистым для инфраструктурных агрегаторов.
  if (!env.isProduction) {
    writeToConsole(entry);
  }
}

export const logger = {
  info(action: string, ctx: LogContext = {}): void {
    write('info', action, ctx);
  },
  warn(action: string, ctx: LogContext = {}): void {
    write('warn', action, ctx);
  },
  error(action: string, ctx: LogContext = {}): void {
    write('error', action, ctx);
  },
};

/**
 * Обёртка для асинхронных операций:
 *   - при успехе пишет `<action>` с уровнем info;
 *   - при ошибке пишет `<action>.failed` с уровнем error и перебрасывает.
 *
 * Удобно для `keygen`-вызовов и API-эндпоинтов.
 */
export async function withLogging<T>(
  action: string,
  ctx: LogContext,
  fn: () => Promise<T>
): Promise<T> {
  try {
    const result = await fn();
    logger.info(action, ctx);
    return result;
  } catch (error) {
    logger.error(`${action}.failed`, { ...ctx, error });
    throw error;
  }
}
