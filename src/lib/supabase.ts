import { createClient } from "@supabase/supabase-js";
import "expo-sqlite/localStorage/install";
import "react-native-url-polyfill/auto";

/**
 * DORMANT. The app is now local-first (see @/db) — nothing imports this.
 *
 * Kept only as a reference for the FUTURE optional encrypted-backup path,
 * which will NOT reuse this plaintext client. That path uploads an opaque
 * libsodium-encrypted blob to an R2 Worker; the server never sees plaintext.
 * Do not wire screens back to this without revisiting the encryption boundary.
 *
 * WARNING (historical): this client stored entry content as PLAINTEXT in cloud
 * Postgres with an anon publishable key shipped in the app binary — i.e. any
 * key holder could read entries if RLS allowed anon SELECT. That is exactly
 * what the local-first migration removes.
 */
export const CLOUD_ENABLED = false;

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase =
  CLOUD_ENABLED && supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          storage: localStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;
