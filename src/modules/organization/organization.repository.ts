import { db } from '@/shared/db';
import { organizations, keys } from '@/entities/schema';
import { eq, count, sql, inArray } from 'drizzle-orm';
import type { OrganizationRow } from './organization.types';

export async function findByName(name: string) {
  return db.select().from(organizations).where(eq(organizations.name, name)).get();
}

/**
 * Поиск организации по коду лицензии.
 *
 * ВНИМАНИЕ: колонка `license` не имеет UNIQUE-индекса (в отличие от `name`).
 * На практике лицензия детерминированно генерируется из имени, а имя уникально,
 * поэтому коллизий быть не должно. Но если в будущем появится «перегенерация
 * лицензии» или импорт — добавьте UNIQUE-индекс на `license`.
 */
export async function findByLicense(license: string) {
  return db.select().from(organizations).where(eq(organizations.license, license)).get();
}

export async function findAllWithKeyCounts(): Promise<OrganizationRow[]> {
  const rows = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      license: organizations.license,
      maxKeys: organizations.maxKeys,
      maxUsers: organizations.maxUsers,
      licenseExpiresAt: organizations.licenseExpiresAt,   // ← новое
      issuedKeys: count(keys.id),
    })
    .from(organizations)
    .leftJoin(
      keys,
      sql`${keys.organizationId} = ${organizations.id} AND ${keys.keyValue} IS NOT NULL`
    )
    .groupBy(organizations.id);

  return rows;
}

export async function insertOrganization(data: { name: string; license: string }) {
  return db.transaction((tx) => {
    const org = tx
      .insert(organizations)
      .values({ ...data, maxKeys: 1, maxUsers: 20 })
      .returning()
      .get();

    tx.insert(keys).values({ organizationId: org.id, hash: '' }).run();

    return org;
  });
}

export async function deleteOrganizations(ids: number[]) {
  if (ids.length === 0) return;
  await db.delete(organizations).where(inArray(organizations.id, ids));
}