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

import { normalizeUsername } from '../utils/auth';

/**
 * Converts a username to an RFC-valid `@werdull.app` email for Supabase Auth
 * while preserving full email addresses when entered directly.
 * Plain `[a-z0-9_]` handles remain `${lower}@werdull.app` for backwards compatibility.
 */
export function toWerdullAuthEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const normalized = normalizeUsername(trimmed).toLowerCase();
  if (/^[a-z0-9_]+$/.test(normalized)) {
    return `${normalized}@werdull.app`;
  }
  const hex = Array.from(new TextEncoder().encode(normalized))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `u.${hex}@werdull.app`;
}
