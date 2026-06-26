import * as SecureStore from "expo-secure-store";

import { randomDbKeyHex } from "./crypto";

const DB_KEY_ALIAS = "journal.db.key";

/**
 * Returns the SQLCipher DB key, generating + persisting it on first launch.
 *
 * INVARIANT: the key lives ONLY in the secure enclave (Keychain/Keystore) and
 * transiently in memory while the DB is open. Never in the DB, env, code, or logs.
 *
 * - WHEN_UNLOCKED_THIS_DEVICE_ONLY: key is not included in iCloud/device backups,
 *   so it cannot leak off-device. (A backed-up key would defeat the whole model.)
 * - requireAuthentication: biometric/passcode gate on read — prompts once at app
 *   open (the only place this is called per cold start).
 *
 * TODO recovery: true E2E means a lost enclave key = unrecoverable data. A future
 * recovery flow hooks in HERE — derive/wrap this key from a user passphrase
 * (libsodium crypto_pwhash) and stash the wrapped copy for the optional cloud
 * backup, so the user can restore on a new device. Stubbed for v1.
 */
export async function getDbKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DB_KEY_ALIAS, {
    requireAuthentication: true,
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  if (existing) {
    if (__DEV__) console.log("DB_KEY", existing); // TEMP — remove, never ship
    return existing;
  }

  const key = await randomDbKeyHex();
  await SecureStore.setItemAsync(DB_KEY_ALIAS, key, {
    requireAuthentication: true,
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}
