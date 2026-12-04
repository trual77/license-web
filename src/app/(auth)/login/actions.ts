'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/shared/db';
import { users } from '@/entities/schema';
import { verifyPassword } from '@/modules/auth/password';
import { createSession } from '@/modules/auth/session';
import { logger } from '@/shared/logger';

export type LoginState = { error: string | null };

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const username = formData.get('username') as string | null;
  const password = formData.get('password') as string | null;

  if (!username || !password) {
    logger.warn('auth.login.failed', {
      meta: { username: username ?? '', reason: 'empty_credentials' },
    });
    return { error: 'Введите логин и пароль' };
  }

  const user = await db.select().from(users).where(eq(users.username, username)).get();

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    logger.warn('auth.login.failed', {
      actor: username,
      meta: { reason: 'invalid_credentials', userExists: !!user },
    });
    return { error: 'Неверный логин или пароль' };
  }

  await createSession(user.id);

  logger.info('auth.login.success', {
    actor: user.username,
    meta: { userId: user.id },
  });

  redirect('/');
}