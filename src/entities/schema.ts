import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

export const sessions = sqliteTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
});

export const organizations = sqliteTable('organizations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  license: text('license').notNull(),
  maxKeys: integer('max_keys').notNull().default(1),        // N — лимит ключей
  maxUsers: integer('max_users').notNull().default(20),     // P — количество пользователей
  /** Срок действия лицензии. NULL = бессрочно. */
  licenseExpiresAt: integer('license_expires_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});
export const keys = sqliteTable('keys', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  organizationId: integer('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  keyValue: text('key_value'),        // NULL = ключ ещё не выдан
  hash: text('hash').notNull(),       // хэш, по которому сгенерирован ключ
  blocked: integer('blocked', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

// Связи для реляционного query builder
export const organizationsRelations = relations(organizations, ({ many }) => ({
  keys: many(keys),
}));

export const keysRelations = relations(keys, ({ one }) => ({
  organization: one(organizations, {
    fields: [keys.organizationId],
    references: [organizations.id],
  }),
}));
