import type { Config } from 'drizzle-kit';
import { env } from './src/shared/env';

export default {
  schema: './src/entities/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: env.dbPath,
  },
  strict: true,
  verbose: true,
} satisfies Config;
