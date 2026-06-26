import { open } from "@op-engineering/op-sqlite";
import { drizzle } from "drizzle-orm/op-sqlite";

import migrations from "../../drizzle/migrations";
import { migrate } from "drizzle-orm/op-sqlite/migrator";

import { getDbKey } from "./key";
import * as schema from "./schema";

let opened: ReturnType<typeof openDb> | null = null;

async function openDb() {
  const encryptionKey = await getDbKey();
  // SQLCipher encrypts the whole file at rest with this key. Plaintext exists
  // only in memory after open. Requires "op-sqlite": { "sqlcipher": true }.
  const client = open({ name: "journal.db", encryptionKey });
  const db = drizzle(client, { schema });
  await migrate(db, migrations);
  return { db, client };
}

function ensureOpen() {
  if (!opened) opened = openDb();
  return opened;
}

/** Opens (once) the encrypted DB, runs migrations, returns the Drizzle instance. */
export function getDb() {
  return ensureOpen().then((o) => o.db);
}

/**
 * The raw op-sqlite client for the already-open (decrypted) connection.
 * Used by the Drizzle Studio dev plugin so it inspects the live DB without
 * re-supplying the key. Dev-only; do not route app reads/writes through this.
 */
export function getDbClient() {
  return ensureOpen().then((o) => o.client);
}

export { schema };
