#!/usr/bin/env tsx
import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db } from '../src/shared/db';
import { users } from '../src/entities/schema';
import { hashPassword } from '../src/modules/auth/password';
import { logger } from '../src/shared/logger';

const command = process.argv[2];

async function main() {
  switch (command) {
    case 'createuser': {
      const [, , , username, password] = process.argv;
      if (!username || !password) {
        console.error('Usage: createuser <user> <password>');
        process.exit(1);
      }
      const existing = await db.select().from(users).where(eq(users.username, username)).get();
      if (existing) {
        logger.warn('cli.user.create.failed', {
          actor: 'cli',
          meta: { username, reason: 'already_exists' },
        });
        console.error(`Пользователь "${username}" уже существует`);
        process.exit(1);
      }
      const inserted = await db
        .insert(users)
        .values({ username, passwordHash: await hashPassword(password) })
        .returning()
        .get();
      logger.info('cli.user.create', {
        actor: 'cli',
        meta: { username, userId: inserted.id },
      });
      console.log(`Пользователь "${username}" создан`);
      break;
    }
    case 'deluser': {
      const [, , , username] = process.argv;
      if (!username) {
        console.error('Usage: deluser <user>');
        process.exit(1);
      }
      const result = await db.delete(users).where(eq(users.username, username)).returning().get();
      if (!result) {
        logger.warn('cli.user.delete.failed', {
          actor: 'cli',
          meta: { username, reason: 'not_found' },
        });
        console.error(`Пользователь "${username}" не найден`);
        process.exit(1);
      }
      logger.info('cli.user.delete', { actor: 'cli', meta: { username } });
      console.log(`Пользователь "${username}" удален`);
      break;
    }
    case 'users': {
      const all = await db.select({ id: users.id, username: users.username }).from(users);
      if (all.length === 0) {
        console.log('Нет пользователей');
      } else {
        console.table(all);
      }
      // Чтение — не логируем: это не операция изменения состояния.
      break;
    }
    default:
      console.error('Неизвестная команда. Доступно: createuser, deluser, users');
      process.exit(1);
  }
}

main().catch((err) => {
  logger.error('cli.error', { actor: 'cli', error: err });
  console.error(err);
  process.exit(1);
});