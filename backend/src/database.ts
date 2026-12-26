import type { DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities/index.js';

/** Database settings, read from .env. Shared by the app and the seed script. */
export function databaseOptions(env: NodeJS.ProcessEnv = process.env): DataSourceOptions {
  return {
    type: 'mysql',
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3307),
    username: env.DB_USER || 'clinic',
    password: env.DB_PASSWORD || 'clinic',
    database: env.DB_NAME || 'clinic',
    entities: ENTITIES,
    // Times are clinic-local wall-clock values (see common/local-datetime.ts).
    dateStrings: true,
    charset: 'utf8mb4',
    // Creates and updates tables from the entities. Fine for development;
    // switch to migrations before going live (see README).
    synchronize: (env.DB_SYNC ?? 'true') === 'true',
    logging: env.DB_LOGGING === 'true',
  };
}
