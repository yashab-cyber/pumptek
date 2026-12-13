import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { NavbarClient, type NavUserSummary } from './navbar-client';

export async function Navbar() {
  const { actor } = await getCurrentActor();

  let userSummary: NavUserSummary | null = null;

  if (actor) {
    let unreadNotifications = 0;
    try {
      const supabase = await createClient();
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', actor.authUser.id)
        .is('read_at', null);
      unreadNotifications = count ?? 0;
    } catch {
      unreadNotifications = 0;
    }

    userSummary = {
      id: actor.authUser.id,
      username: actor.profile?.username ?? null,
      displayName: actor.profile?.display_name ?? null,
      primaryRole: actor.profile?.primary_role ?? 'COMMUNITY',
      isModeratorOrAdmin: actor.isModeratorOrAdmin,
      unreadNotifications,
    };
  }

  return <NavbarClient user={userSummary} />;
}
