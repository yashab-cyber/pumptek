import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';
import { getSupabasePublishableKey, getSupabaseUrl } from './env';

/**
 * Creates a singleton-backed browser Supabase client using the public URL
 * and publishable key. Safe for Client Components and Realtime listeners.
 */
export function createClient() {
  return createBrowserClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey()
  );
}
