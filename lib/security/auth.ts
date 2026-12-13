import type { User as AuthUser } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { Tables } from '@/types/database';
import { apiError } from './api-response';

export type AppRole = 'COMMUNITY' | 'DEVELOPER' | 'CREATOR' | 'MODERATOR' | 'ADMIN';

export type AuthenticatedActor = {
  authUser: AuthUser;
  profile: Tables<'users'> | null;
  roles: AppRole[];
  isAdmin: boolean;
  isModeratorOrAdmin: boolean;
};

/**
 * Derives the current authenticated user strictly from Supabase Auth (`getUser()`).
 * Never trusts client-supplied user IDs or roles.
 */
export async function getCurrentActor(): Promise<{
  actor: AuthenticatedActor | null;
  infraError: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return { actor: null, infraError: 'Supabase environment variables are not configured.' };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      // AuthSessionMissingError is expected for anonymous visitors
      if (authError.name === 'AuthSessionMissingError' || authError.status === 400) {
        return { actor: null, infraError: null };
      }
      console.error('[auth] supabase.auth.getUser error:', authError.message);
      return { actor: null, infraError: null };
    }

    if (!user) {
      return { actor: null, infraError: null };
    }

    const [{ data: profile, error: profileError }, { data: roleRows }] =
      await Promise.all([
        supabase.from('users').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', user.id),
      ]);

    if (profileError) {
      console.error('[auth] failed to load user profile:', profileError.message);
    }

    const roleSet = new Set<AppRole>();
    if (profile?.primary_role) {
      roleSet.add(profile.primary_role as AppRole);
    }
    for (const row of roleRows ?? []) {
      roleSet.add(row.role as AppRole);
    }
    if (roleSet.size === 0) {
      roleSet.add('COMMUNITY');
    }

    const roles = Array.from(roleSet);
    const isAdmin = roles.includes('ADMIN');
    const isModeratorOrAdmin = isAdmin || roles.includes('MODERATOR');

    return {
      actor: {
        authUser: user,
        profile: profile ?? null,
        roles,
        isAdmin,
        isModeratorOrAdmin,
      },
      infraError: null,
    };
  } catch (err) {
    // Allow Next.js static rendering / control-flow signals (e.g., cookies() bailout) to propagate cleanly.
    if (
      err &&
      typeof err === 'object' &&
      'digest' in err &&
      typeof (err as { digest?: unknown }).digest === 'string' &&
      ((err as { digest: string }).digest === 'DYNAMIC_SERVER_USAGE' ||
        (err as { digest: string }).digest.startsWith('NEXT_'))
    ) {
      throw err;
    }
    console.error('[auth] unexpected error resolving actor:', err);
    return {
      actor: null,
      infraError: 'Authentication service is temporarily unavailable.',
    };
  }
}

export async function requireApiActor() {
  const { actor, infraError } = await getCurrentActor();
  if (infraError) {
    return {
      actor: null,
      errorResponse: apiError(infraError, 'INTERNAL_ERROR', 503),
    };
  }
  if (!actor) {
    return {
      actor: null,
      errorResponse: apiError('Authentication required.', 'UNAUTHORIZED', 401),
    };
  }
  if (actor.profile?.is_suspended) {
    const until = actor.profile.suspended_until
      ? new Date(actor.profile.suspended_until).getTime()
      : null;
    if (!until || until > Date.now()) {
      return {
        actor: null,
        errorResponse: apiError(
          'Your account is currently suspended.',
          'FORBIDDEN',
          403
        ),
      };
    }
  }
  return { actor, errorResponse: null };
}

export async function requireApiAdmin() {
  const result = await requireApiActor();
  if (result.errorResponse || !result.actor) return result;
  if (!result.actor.isAdmin) {
    return {
      actor: null,
      errorResponse: apiError('Administrator role required.', 'FORBIDDEN', 403),
    };
  }
  return result;
}

export async function requireApiModeratorOrAdmin() {
  const result = await requireApiActor();
  if (result.errorResponse || !result.actor) return result;
  if (!result.actor.isModeratorOrAdmin) {
    return {
      actor: null,
      errorResponse: apiError(
        'Moderator or administrator role required.',
        'FORBIDDEN',
        403
      ),
    };
  }
  return result;
}
