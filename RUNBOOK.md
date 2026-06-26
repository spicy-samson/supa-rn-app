# RUNBOOK

Backend = **local-first, encrypted SQLite on device**. No server is the source of truth.

- **Storage:** `op-sqlite` + **SQLCipher** (whole DB encrypted at rest).
- **ORM:** Drizzle (`drizzle-orm/op-sqlite`) — schema, typed queries, migrations.
- **Key:** libsodium-generated, stored in the secure enclave (`expo-secure-store`, Keychain), biometric-gated. Never in DB / env / code / logs.
- **Cloud (Supabase):** dormant behind `CLOUD_ENABLED=false`. Not used.

Key files: [src/db/schema.ts](src/db/schema.ts), [src/db/index.ts](src/db/index.ts), [src/db/key.ts](src/db/key.ts), [src/db/journal-repo.ts](src/db/journal-repo.ts), `drizzle/` (generated migrations).

---

## 1. Install / setup

```bash
npm install              # runs postinstall → patch-package (see §7)
npx expo prebuild --clean --platform ios   # only if ios/ missing or native deps changed
```

If CocoaPods fails with a Unicode/ASCII-8BIT error, it's a locale bug, not a dep problem:

```bash
cd ios && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 pod install
```

---

## 2. Run the app (dev)

Native modules (op-sqlite, libsodium) require a **dev build** — Expo Go won't work.

```bash
npx expo run:ios     # builds + installs dev client + starts Metro (~10-20 min first time)
```

Already built, only JS changed:

```bash
npx expo start       # then press i, or r to reload
```

`Base module not found` / `Libsodium module not defined` = running a stale binary without the native modules. Rebuild with `npx expo run:ios`.

---

## 3. Database migrations

Schema lives in [src/db/schema.ts](src/db/schema.ts). Migrations apply automatically on launch via `migrate(db, migrations)` in [src/db/index.ts](src/db/index.ts).

**Generate a migration after editing the schema:**

```bash
npm run db:generate    # drizzle-kit generate → drizzle/NNNN_*.sql + rewrites drizzle/migrations.js
```

Then reload the app — the new migration applies on next `getDb()`.

### Add a new table

1. Add the table to [src/db/schema.ts](src/db/schema.ts):
   ```ts
   export const moods = sqliteTable("moods", {
     id: text("id").primaryKey(),
     entryDate: text("entry_date").notNull(),
     score: integer("score").notNull(),
     createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
   });
   ```
2. `npm run db:generate` — verify the new `mNNNN` import landed in `drizzle/migrations.js`.
3. Reload the app (migration auto-applies).
4. Add repo functions in [src/db/journal-repo.ts](src/db/journal-repo.ts).

Adding a column = same flow. SQLite `ALTER` is limited (no drop/rename pre-3.25); Drizzle handles add-column directly, complex changes generate a table-rebuild migration.

---

## 4. Running queries from code

The DB is encrypted — there is no external CLI access without the key (see §5). In code, on the open `db`:

```ts
import { sql } from "drizzle-orm";

await db.select().from(entries);                       // Drizzle builder
await db.all(sql`SELECT name FROM sqlite_master WHERE type='table'`);  // list tables
await db.all(sql`PRAGMA table_info(entries)`);         // columns
await db.run(sql`DELETE FROM tasks WHERE entry_date < '2026-01-01'`);  // mutate
```

`.all` = rows back, `.run` = no rows (writes/DDL).

---

## 5. Inspect the encrypted DB from the CLI

Needs **`sqlcipher`** (plain `sqlite3` / DB Browser can't decrypt). Key lives in the Keychain.

```bash
brew install sqlcipher
```

**Get the key** (dev only). Temporarily log it in [src/db/key.ts](src/db/key.ts) `getDbKey`, before each return:

```ts
if (__DEV__) console.log("DB_KEY", existing ?? key); // TEMP — remove, never ship
```

Reload, copy the 64-char hex from the Metro console. **Remove this log after** (Invariant: key is never logged).

**Pull the DB file** (op-sqlite stores it under `Library/`, not `Documents/`; container ID changes each reinstall, so always re-resolve):

```bash
DIR=$(xcrun simctl get_app_container booted com.anonymous.supa-rn-app data)
cp "$DIR/Library/journal.db" /tmp/
```

**Open + query:**

```bash
sqlcipher /tmp/journal.db
```
```sql
PRAGMA key = '<PASTE_64_HEX_KEY>';   -- op-sqlite applies the key as a passphrase
.tables
SELECT * FROM entries;
SELECT * FROM tasks;
```

First statement after `PRAGMA key` must succeed. `file is not a database` = wrong key or KDF mismatch — try `PRAGMA cipher_compatibility = 4;` before the key. Inspect read-only to be safe.

---

## 6. Reset / wipe local data

```bash
xcrun simctl uninstall booted com.anonymous.supa-rn-app   # drops the DB + the Keychain key
npx expo run:ios                                          # fresh first-launch: new key + empty DB
```

Deleting just `Library/journal.db` without clearing the Keychain leaves a stale key that won't match a regenerated DB.

---

## 7. patch-package (drizzle ⇄ op-sqlite fix)

drizzle-orm 0.45.2's op-sqlite driver targets the old op-sqlite API; op-sqlite 17 changed return shapes (`executeRaw` returns `{rawRows}`, `execute` is async). Patch in `patches/drizzle-orm+0.45.2.patch` fixes the driver. Applied automatically by the `postinstall` hook on every `npm install`. Don't hand-edit `node_modules`; if the driver changes, re-run:

```bash
npx patch-package drizzle-orm
```

---

## 8. Security invariants (do not violate)

1. The encryption key never leaves the secure enclave; never persisted in DB / env / code / logs.
2. No plaintext entry content is ever written to disk unencrypted or sent over the network.
3. Search, calendar, and all reads run against the local decrypted DB — no server round-trips.

**Before committing:** strip any temp debug — the `DB_KEY` log (§5) and the ENTRIES/TASKS dump in [src/app/_layout.tsx](src/app/_layout.tsx) (logs plaintext content).
