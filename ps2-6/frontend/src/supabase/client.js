// Supabase JS client — AUTH ONLY.
//
// The browser uses Supabase exclusively for authentication (sign in / sign
// out / session refresh). It NEVER queries tables: all application data goes
// through the FastAPI backend with the user's JWT as a Bearer token.
// Only the publishable (anon) key is used here — the secret key must never
// appear in frontend code or env files prefixed with VITE_.

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_PUBLISHABLE_KEY = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const isSupabaseConfigured = () =>
  Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

let _client = null;

export function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return _client;
}
