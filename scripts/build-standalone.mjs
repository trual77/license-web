#!/usr/bin/env node
/**
 * Собирает Next.js в режиме output: 'standalone' и докладывает
 * в .next/standalone/ всё, что Next сам не копирует:
 *
 *   - .next/static/  — клиентские JS/CSS
 *   - public/        — статика (если есть)
 *   - drizzle/       — миграции для shared/db.ts
 *   - keygen/        — бинарник keygen
 *   - data/          — пустая папка под SQLite
 *   - .env*          — конфиг
 *   - cli.cjs        — CLI, скомпилированный esbuild (см. ниже)
 *
 * Проверяет наличие нативного .node-бинарника better-sqlite3.
 *
 * Запуск: node scripts/build-standalone.mjs
 *   или: npm run build:standalone
 */

import { cp, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();
const STANDALONE = path.join(ROOT, '.next', 'standalone');

// ─── Утилиты ──────────────────────────────────────────────────────────────

function run(cmd, args, label) {
  return new Promise((resolve, reject) => {
    console.log(`▶ ${label ?? `${cmd} ${args.join(' ')}`}`);
    const child = spawn(cmd, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`))
    );
    child.on('error', reject);
  });
}

async function copyDir(src, dest, { required = false } = {}) {
  if (!existsSync(src)) {
    if (required) {
      throw new Error(`Required path missing: ${path.relative(ROOT, src)}`);
    }
    console.warn(`  ⚠ skip (not found): ${path.relative(ROOT, src)}`);
    return;
  }
  await cp(src, dest, { recursive: true });
  console.log(`  ✓ ${path.relative(ROOT, src)} → ${path.relative(ROOT, dest)}`);
}

async function copyFileIfExists(src, dest) {
  if (!existsSync(src)) return;
  await cp(src, dest);
  console.log(`  ✓ ${path.relative(ROOT, src)}`);
}

// ─── Шаги сборки ──────────────────────────────────────────────────────────

async function buildNext() {
  await run('npx', ['next', 'build'], 'next build');
  if (!existsSync(STANDALONE)) {
    throw new Error(
      `.next/standalone not found. Check "output: 'standalone'" in next.config.ts`
    );
  }
}

async function copyRuntimeAssets() {
  console.log('▶ assembling standalone bundle');

  // Клиентские статики (без них — 404 на /_next/static/*, нет гидратации)
  await copyDir(
    path.join(ROOT, '.next', 'static'),
    path.join(STANDALONE, '.next', 'static'),
    { required: true }
  );

  // Публичная статика (favicon и т.п.) — может отсутствовать
  await copyDir(
    path.join(ROOT, 'public'),
    path.join(STANDALONE, 'public')
  );

  // Миграции (shared/db.ts читает их из cwd/drizzle)
  await copyDir(
    path.join(ROOT, 'drizzle'),
    path.join(STANDALONE, 'drizzle'),
    { required: true }
  );

  // Бинарник keygen (env.keygenPath по умолчанию <cwd>/keygen/keygen)
  await copyDir(
    path.join(ROOT, 'keygen'),
    path.join(STANDALONE, 'keygen'),
    { required: true }
  );

  // Пустая data/ — прод стартует с чистой схемой, dev-БД не тащим
  const dataDir = path.join(STANDALONE, 'data');
  await mkdir(dataDir, { recursive: true });
  console.log(`  ✓ ensured ${path.relative(ROOT, dataDir)}/`);

  // .env* — server.js читает их из cwd
  for (const name of [
    '.env',
    '.env.production',
    '.env.local',
    '.env.production.local',
  ]) {
    await copyFileIfExists(
      path.join(ROOT, name),
      path.join(STANDALONE, name)
    );
  }
}

async function buildCli() {
  console.log('▶ building CLI');

  // esbuild бандлит scripts/cli.ts и его зависимости (включая @/... алиасы
  // из tsconfig.json) в один CommonJS-файл. better-sqlite3 выносим наружу:
  // он нативный и уже лежит в .next/standalone/node_modules.
  await run(
    'npx',
    [
      'esbuild',
      'scripts/cli.ts',
      '--bundle',
      '--platform=node',
      '--target=node22',
      '--format=cjs',
      '--outfile=.next/standalone/cli.cjs',
      '--external:better-sqlite3',
    ],
    'esbuild cli.ts → cli.cjs'
  );

  const out = path.join(STANDALONE, 'cli.cjs');
  if (!existsSync(out)) {
    throw new Error(`CLI bundle not produced: ${path.relative(ROOT, out)}`);
  }
  console.log(`  ✓ ${path.relative(ROOT, out)}`);
}

async function checkNativeBinary() {
  const nativeBin = path.join(
    STANDALONE,
    'node_modules',
    'better-sqlite3',
    'build',
    'Release',
    'better_sqlite3.node'
  );
  if (!existsSync(nativeBin)) {
    console.warn('');
    console.warn(`  ⚠ missing native binary: ${path.relative(ROOT, nativeBin)}`);
    console.warn('    Copy manually:');
    console.warn('      node_modules/better-sqlite3/build/Release/better_sqlite3.node');
    console.warn('      → .next/standalone/node_modules/better-sqlite3/build/Release/');
    console.warn('    (nft не всегда трассирует нативные .node-файлы)');
    return;
  }
  console.log('  ✓ better-sqlite3 native binary present');
}

// ─── main ─────────────────────────────────────────────────────────────────

async function main() {
  await buildNext();
  await copyRuntimeAssets();
  await buildCli();
  await checkNativeBinary();

  console.log('');
  console.log(`✓ Standalone ready: ${path.relative(ROOT, STANDALONE)}`);
  console.log('');
  console.log('  Server:');
  console.log(`    cd ${path.relative(ROOT, STANDALONE)}`);
  console.log('    node server.js');
  console.log('');
  console.log('  CLI:');
  console.log(`    cd ${path.relative(ROOT, STANDALONE)}`);
  console.log('    node cli.cjs createuser <user> <password>');
  console.log('    node cli.cjs deluser <user>');
  console.log('    node cli.cjs users');
  console.log('');
  console.log('  Env: PORT (3000), HOSTNAME (0.0.0.0), DB_PATH, KEYGEN_PATH,');
  console.log('       LOGS_DIR, SESSION_MAX_AGE_SECONDS');
}

main().catch((err) => {
  console.error('');
  console.error('✗ build failed:', err.message);
  process.exit(1);
});