import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));      // server/src or server/dist
export const ROOT = resolve(here, '../..');                  // repo root

// Load ../.env if present (Node ≥ 20.12 has process.loadEnvFile; no dotenv dependency)
const envFile = resolve(ROOT, '.env');
if (existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

const env = process.env;

export const config = {
  port: Number(env.PORT || 4000),
  isProd: env.NODE_ENV === 'production',
  databasePath: resolve(ROOT, env.DATABASE_PATH || 'server/data/arcen.db'),
  adminToken: (env.ADMIN_TOKEN || '').trim(),
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
  clientDist: resolve(ROOT, 'client/dist'),
};
