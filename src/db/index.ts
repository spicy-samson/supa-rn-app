import { open } from "@op-engineering/op-sqlite";
import { drizzle } from "drizzle-orm/op-sqlite";

import migrations from "../../drizzle/migrations";
import { migrate } from "drizzle-orm/op-sqlite/migrator";

import { getDbKey } from "./key";
import * as schema from "./schema";

let dbPromise: ReturnType<typeof openDb> | null = null;

async function openDb() {
  const encryptionKey = await getDbKey();
  // SQLCipher encrypts the whole file at rest with this key. Plaintext exists
  // only in memory after open. Requires "op-sqlite": { "sqlcipher": true }.
  const client = open({ name: "journal.db", encryptionKey });
  const db = drizzle(client, { schema });
  await migrate(db, migrations);
  return db;
}

/** Opens (once) the encrypted DB, runs migrations, returns the Drizzle instance. */
export function getDb() {
  if (!dbPromise) dbPromise = openDb();
  return dbPromise;
}

export { schema };
