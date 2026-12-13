import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { getSupabaseUrl } from './env';

/**
 * Returns a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY when configured.
 * Returns null when the key is omitted so callers can handle degraded/unavailable admin tasks safely.
 */
export function createAdminClient(): SupabaseClient<Database> | null {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return null;
  }

  return createClient<Database>(getSupabaseUrl(), serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
