import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://vkzdfsvtsfvrqwylyjav.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_k7Jygwwy3nARpNo6NEygKw_6w2K599t';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * Converts a plain username to `${username.toLowerCase()}@werdull.app`
 * while preserving full email addresses when entered directly.
 */
export function toWerdullAuthEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  return `${trimmed.toLowerCase()}@werdull.app`;
}
