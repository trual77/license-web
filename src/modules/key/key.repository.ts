import { db } from '@/shared/db';
import { keys } from '@/entities/schema';
import { eq, and, isNull, isNotNull, count, asc, sql } from 'drizzle-orm';

// ─── Чтение ─────────────────────────────────────────────────────────────────

/**
 * Все слоты организации в порядке добавления — для формы редактирования.
 * Возвращает только те поля, которые нужны UI (без hash и createdAt).
 */
export async function findKeysByOrganization(orgId: number) {
  return db
    .select({ id: keys.id, keyValue: keys.keyValue, blocked: keys.blocked })
    .from(keys)
    .where(eq(keys.organizationId, orgId))
    .orderBy(asc(keys.id));
}

/**
 * Ключ организации по хэшу. Нужен для:
 *   - идемпотентности POST /api/keygen (повторный вызов с тем же hash);
 *   - проверки блокировки.
 */
export async function findKeyByHash(orgId: number, hash: string) {
  return db
    .select()
    .from(keys)
    .where(and(eq(keys.organizationId, orgId), eq(keys.hash, hash)))
    .get();
}

/**
 * Ключ по id с проверкой принадлежности организации.
 * Вторая часть условия — защита от подмены keyId клиентом.
 */
export async function findKeyById(orgId: number, keyId: number) {
  return db
    .select()
    .from(keys)
    .where(and(eq(keys.id, keyId), eq(keys.organizationId, orgId)))
    .get();
}

/** Количество выданных ключей (у слота заполнен keyValue). */
export async function countIssuedKeys(orgId: number): Promise<number> {
  const row = await db
    .select({ value: count() })
    .from(keys)
    .where(and(eq(keys.organizationId, orgId), isNotNull(keys.keyValue)))
    .get();
  return row?.value ?? 0;
}

/**
 * Первый свободный незаблокированный слот — куда API запишет ключ.
 * Свободный = keyValue IS NULL (ещё не выдан).
 */
export async function findFirstFreeSlot(orgId: number) {
  return db
    .select()
    .from(keys)
    .where(
      and(
        eq(keys.organizationId, orgId),
        isNull(keys.keyValue),
        eq(keys.blocked, false)
      )
    )
    .orderBy(asc(keys.id))
    .get();
}

// ─── Запись ─────────────────────────────────────────────────────────────────

/**
 * Атомарное заполнение слота: WHERE key_value IS NULL.
 * Возвращает undefined, если слот уже занят конкурентным запросом.
 */
export async function fillKeySlotIfFree(
  slotId: number,
  hash: string,
  keyValue: string
) {
  return db
    .update(keys)
    .set({ hash, keyValue })
    .where(and(eq(keys.id, slotId), isNull(keys.keyValue)))
    .returning()
    .get();
}

/**
 * Атомарное переключение blocked.
 * SQL-выражение NOT blocked вместо read-modify-write — безопасно при гонках.
 */
export async function toggleBlocked(keyId: number) {
  return db
    .update(keys)
    .set({ blocked: sql`NOT ${keys.blocked}` })
    .where(eq(keys.id, keyId))
    .returning()
    .get();
}

/**
 * Вставка пустого слота. Вызывается только вместе с инкрементом maxKeys
 * (см. actions.ts / organization.repository.ts) — внутри транзакции.
 */
export async function insertEmptyKeySlot(orgId: number) {
  return db
    .insert(keys)
    .values({ organizationId: orgId, hash: '' })
    .returning()
    .get();
}