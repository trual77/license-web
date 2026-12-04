'use server';

import { redirect } from 'next/navigation';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db';
import { organizations, keys } from '@/entities/schema';
import { createOrganization } from '@/modules/organization/organization.service';
import { deleteOrganizations } from '@/modules/organization/organization.repository';
import * as keyRepo from '@/modules/key/key.repository';
import { getCurrentUser, destroySession } from '@/modules/auth/session';
import { logger } from '@/shared/logger';

type CreateOrgResult =
  | { success: true }
  | { success: false; error: string };

async function currentActor(): Promise<string> {
  try {
    const user = await getCurrentUser();
    return user?.username ?? 'anonymous';
  } catch {
    return 'anonymous';
  }
}

export async function createOrganizationAction(name: string): Promise<CreateOrgResult> {
  const actor = await currentActor();
  try {
    const org = await createOrganization(name);
    logger.info('organization.create', {
      actor,
      meta: { name: org.name, license: org.license, orgId: org.id },
    });
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Неизвестная ошибка';
    logger.error('organization.create.failed', { actor, meta: { name }, error });
    return { success: false, error: message };
  }
}

export async function deleteOrganizationsAction(ids: number[]) {
  const actor = await currentActor();
  try {
    await deleteOrganizations(ids);
    logger.info('organization.delete', { actor, meta: { ids } });
    return { success: true as const };
  } catch (error) {
    logger.error('organization.delete.failed', { actor, meta: { ids }, error });
    throw error;
  }
}

export async function updateMaxUsersAction(orgId: number, maxUsers: number) {
  if (!Number.isInteger(maxUsers) || maxUsers < 1) {
    throw new Error('Количество пользователей должно быть положительным целым');
  }
  const actor = await currentActor();
  try {
    const before = db
      .select({ maxUsers: organizations.maxUsers })
      .from(organizations)
      .where(eq(organizations.id, orgId))
      .get();

    db.update(organizations)
      .set({ maxUsers })
      .where(eq(organizations.id, orgId))
      .run();

    logger.info('organization.maxUsers.update', {
      actor,
      meta: { orgId, from: before?.maxUsers, to: maxUsers },
    });
  } catch (error) {
    logger.error('organization.maxUsers.update.failed', {
      actor,
      meta: { orgId, maxUsers },
      error,
    });
    throw error;
  }
}

export async function addKeySlotAction(orgId: number) {
  const actor = await currentActor();
  try {
    db.transaction((tx) => {
      tx.update(organizations)
        .set({ maxKeys: sql`${organizations.maxKeys} + 1` })
        .where(eq(organizations.id, orgId))
        .run();
      tx.insert(keys).values({ organizationId: orgId, hash: '' }).run();
    });
    logger.info('key.slot.add', { actor, meta: { orgId } });
  } catch (error) {
    logger.error('key.slot.add.failed', { actor, meta: { orgId }, error });
    throw error;
  }
}

export async function toggleKeyBlockedAction(orgId: number, keyId: number) {
  const actor = await currentActor();
  const key = await keyRepo.findKeyById(orgId, keyId);
  if (!key) {
    logger.warn('key.block.failed', { actor, meta: { orgId, keyId, reason: 'not_found' } });
    throw new Error('Ключ не найден');
  }
  try {
    const updated = await keyRepo.toggleBlocked(keyId);
    const action = updated?.blocked ? 'key.block' : 'key.unblock';
    logger.info(action, {
      actor,
      meta: { orgId, keyId, hasKeyValue: !!key.keyValue },
    });
  } catch (error) {
    logger.error('key.toggle.failed', { actor, meta: { orgId, keyId }, error });
    throw error;
  }
}

export async function logoutAction() {
  const actor = await currentActor();
  await destroySession();
  logger.info('auth.logout', { actor });
  redirect('/login');
}

export async function updateLicenseExpiryAction(
  orgId: number,
  expiresAt: Date | null
) {
  const actor = await currentActor();
  if (expiresAt !== null && Number.isNaN(expiresAt.getTime())) {
    throw new Error('Некорректная дата');
  }
  try {
    const before = db
      .select({ licenseExpiresAt: organizations.licenseExpiresAt })
      .from(organizations)
      .where(eq(organizations.id, orgId))
      .get();

    db.update(organizations)
      .set({ licenseExpiresAt: expiresAt })
      .where(eq(organizations.id, orgId))
      .run();

    logger.info('organization.licenseExpiry.update', {
      actor,
      meta: {
        orgId,
        from: before?.licenseExpiresAt?.toISOString() ?? null,
        to: expiresAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    logger.error('organization.licenseExpiry.update.failed', {
      actor,
      meta: { orgId },
      error,
    });
    throw error;
  }
}
