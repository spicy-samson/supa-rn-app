/**
 * FUTURE optional encrypted backup. NOT built yet — this file only marks the
 * seam so the local-first core stays clean.
 *
 * Encryption boundary holds: the client encrypts a blob with libsodium and
 * uploads only ciphertext to a Cloudflare R2 Worker. The server (R2 + D1) never
 * sees plaintext. The only cleartext that may live server-side is sync metadata
 * (id, version, updatedAt) in D1.
 *
 * Out of scope: live multi-device sync. When sync lands it's last-write-wins per
 * row on `updatedAt` (columns already exist in @/db/schema). No CRDTs.
 *
 * Recovery: a backup key must be derivable from a user passphrase
 * (libsodium crypto_pwhash) so a new device can restore — wire alongside the
 * recovery flow stubbed in @/db/key (getDbKey).
 */

/** Per-row sync metadata — the ONLY thing that may be stored unencrypted in D1. */
export type SyncMeta = {
  id: string;
  version: number;
  updatedAt: number; // epoch ms
};

/** Encrypt a DB export into an opaque blob (libsodium crypto_secretstream). */
export async function encryptBackup(_plaintext: Uint8Array): Promise<Uint8Array> {
  throw new Error("backup not implemented");
}

/** Upload an opaque ciphertext blob to the R2 Worker. */
export async function uploadBlob(_blob: Uint8Array, _meta: SyncMeta): Promise<void> {
  throw new Error("backup not implemented");
}
