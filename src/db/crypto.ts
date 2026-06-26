import sodium from "react-native-libsodium";

/**
 * libsodium must finish WASM/native init before any primitive is called.
 * Every caller awaits this once.
 */
export const sodiumReady: Promise<void> = sodium.ready;

/** 32 random bytes (256-bit) as hex — the SQLCipher DB key. */
export async function randomDbKeyHex(): Promise<string> {
  await sodiumReady;
  return sodium.to_hex(sodium.randombytes_buf(32));
}

/** 128-bit random id as hex. Globally unique, no coordination needed. */
export async function newId(): Promise<string> {
  await sodiumReady;
  return sodium.to_hex(sodium.randombytes_buf(16));
}
