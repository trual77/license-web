import { runKeygen } from '@/shared/exec';
import { findByLicense } from '@/modules/organization/organization.repository';
import { logger } from '@/shared/logger';
import * as repo from './key.repository';

export interface IssueKeyResult {
  name: string;
  license: string;
  key: string;
  count_users: number;
}

function formatDate(d: Date): string {
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}.${month}.${year}`;
}

/**
 * Выдаёт ключ по лицензии. `name` не принимается — организация
 * определяется однозначно по `license`.
 *
 * Порядок проверок:
 *   1. Организация по license              → «Не найдена лицензия»
 *   2. Срок действия лицензии (если задан) → «Срок лицензии истек <дата>»
 *   3. Ключ по hash уже выдан и заблокирован → «Ключ лицензии заблокирован»
 *   4. Ключ по hash уже выдан и не заблокирован → возврат (идемпотентность)
 *   5. Лимит выданных ключей == N          → «Лимит ключей N исчерпан»
 *   6. Свободный слот отсутствует          → «Лимит ключей N исчерпан»
 *   7. `keygen key <hash>`
 *   8. Атомарная запись в слот
 */
export async function issueKey(params: {
  license: string;
  hash: string;
}): Promise<IssueKeyResult> {
  // 1. Организация по лицензии
  const org = await findByLicense(params.license);
  if (!org) {
    throw new Error('Не найдена лицензия');
  }

  // 2. Срок действия (сравниваем по началу суток UTC)
  if (org.licenseExpiresAt) {
    const todayUTC = new Date();
    todayUTC.setUTCHours(0, 0, 0, 0);
    const expiryUTC = new Date(org.licenseExpiresAt);
    expiryUTC.setUTCHours(0, 0, 0, 0);
    if (expiryUTC.getTime() < todayUTC.getTime()) {
      throw new Error(`Срок лицензии истек ${formatDate(org.licenseExpiresAt)}`);
    }
  }

  // 3–4. Идемпотентность + проверка блокировки
  const existing = await repo.findKeyByHash(org.id, params.hash);
  if (existing) {
    if (existing.blocked) {
      throw new Error('Ключ лицензии заблокирован');
    }
    if (existing.keyValue) {
      // Тот же hash уже получал ключ — возвращаем, не тратя лимит
      return {
        name: org.name,
        license: org.license,
        key: existing.keyValue,
        count_users: org.maxUsers,
      };
    }
    // Редкий случай: слот с hash уже есть, но keyValue = null.
    // Падаем ниже и заполним этот же слот — не ищем новый.
  }

  // 5. Лимит (только если ключ ещё не выдан)
  if (!existing?.keyValue) {
    const issued = await repo.countIssuedKeys(org.id);
    if (issued >= org.maxKeys) {
      throw new Error(`Лимит ключей ${org.maxKeys} исчерпан`);
    }
  }

  // 6. Свободный слот
  const slot = existing ?? (await repo.findFirstFreeSlot(org.id));
  if (!slot) {
    throw new Error(`Лимит ключей ${org.maxKeys} исчерпан`);
  }

  // 7. keygen
  const output = await runKeygen(['key', params.hash]);
  const match = output.match(/^key:\s*([0-9A-F-]+)$/i);
  const keyValue = match?.[1];
  if (!keyValue) {
    logger.error('keygen.key.failed', {
      actor: org.name,
      meta: { hash: params.hash, output },
      error: 'unexpected_keygen_output',
    });
    throw new Error(`Неожиданный вывод keygen: ${output}`);
  }
  logger.info('keygen.key.success', {
    actor: org.name,
    meta: { hash: params.hash, key: keyValue },
  });

  // 8. Атомарная запись
  const filled = await repo.fillKeySlotIfFree(slot.id, params.hash, keyValue);
  if (!filled) {
    throw new Error('Свободный слот занят конкурентным запросом, повторите');
  }

  return {
    name: org.name,
    license: org.license,
    key: keyValue,
    count_users: org.maxUsers,
  };
}