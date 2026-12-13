import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';
import { getSupabasePublishableKey, getSupabaseUrl } from './env';

/**
 * Creates a request-scoped Supabase server client using Next.js cookies.
 * Always use `supabase.auth.getUser()` or `supabase.auth.getClaims()` for authorization.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Ignored when called from Server Components; middleware handles cookie refresh.
          }
        },
      },
    }
  );
}
