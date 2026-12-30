import { DrizzleAppSchema } from '@powersync/drizzle-driver';

import { localDrizzleSchema } from './local-schema';
import { syncedDrizzleSchema } from './schema';

/** Complete PowerSync schema: synced tables plus localOnly device tables. */
export const drizzleSchema = {
  ...syncedDrizzleSchema,
  ...localDrizzleSchema,
} as const;

export const AppSchema = new DrizzleAppSchema(drizzleSchema);

export type KindawnDrizzleSchema = typeof drizzleSchema;
