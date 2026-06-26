import type { DB, Scalar } from "@op-engineering/op-sqlite";

/**
 * expo-drizzle-studio-plugin speaks the expo-sqlite API (prepareAsync /
 * executeAsync / executeForRawResultAsync / getAllAsync / withTransactionAsync).
 * op-sqlite exposes none of those, so this thin adapter maps the handful of
 * methods the plugin actually calls onto the op-sqlite client. Dev-only — the
 * app's real reads/writes go through Drizzle, never this.
 */
export function opSqliteStudioAdapter(client: DB) {
  return {
    prepareAsync: async (sql: string) => ({
      // Drizzle Studio's normal path: row objects keyed by column name.
      executeAsync: async (params: Scalar[] = []) => {
        const res = await client.execute(sql, params);
        return { getAllAsync: async () => res.rows ?? [] };
      },
      // arrayMode path: positional value arrays (Studio orders columns itself).
      executeForRawResultAsync: async (params: Scalar[] = []) => {
        const res = await client.executeRaw(sql, params);
        return { getAllAsync: async () => res.rawRows ?? [] };
      },
    }),
    // ponytail: queries inside run on the client, not the tx handle, so they
    // auto-commit rather than being truly transactional. Fine for Studio's
    // single-statement edits; wire tx.execute through if batch atomicity matters.
    withTransactionAsync: async (fn: () => Promise<void>) => {
      await client.transaction(async () => {
        await fn();
      });
    },
  };
}
