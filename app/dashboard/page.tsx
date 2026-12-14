import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { getOwnFullProfile } from '@/lib/services/profiles.service';
import { listUserCollaborations } from '@/lib/services/collaborations.service';
import { getOwnReferralOverview } from '@/lib/services/referrals.service';
import { createClient } from '@/lib/supabase/server';
import {
  DashboardClient,
  type DashboardTab,
} from '@/components/dashboard/dashboard-client';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export const dynamic = 'force-dynamic';

const VALID_TABS = new Set<DashboardTab>([
  'overview',
  'projects',
  'collaborations',
  'referrals',
  'saved',
  'wallets',
  'settings',
]);

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/dashboard');
  }

  const params = await searchParams;
  const initialTab: DashboardTab =
    params.tab && VALID_TABS.has(params.tab as DashboardTab)
      ? (params.tab as DashboardTab)
      : 'overview';

  const supabase = await createClient();

  const [
    fullProfile,
    myProjectsRes,
    myCollaborations,
    savedProjectsRes,
    achievementsRes,
    notificationsRes,
    referralOverview,
    followersRes,
  ] = await Promise.all([
    getOwnFullProfile(actor.authUser.id),
    supabase
      .from('projects')
      .select(
        'id, slug, name, visibility, dev_status, votes_count, collaborations_count, updated_at'
      )
      .eq('owner_id', actor.authUser.id)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false }),
    listUserCollaborations(actor.authUser.id),
    supabase
      .from('project_bookmarks')
      .select(
        'project:projects(id, slug, name, tagline, dev_status)'
      )
      .eq('user_id', actor.authUser.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('user_achievements')
      .select('awarded_at, achievement:achievements(name, description, category)')
      .eq('user_id', actor.authUser.id)
      .order('awarded_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', actor.authUser.id)
      .order('created_at', { ascending: false })
      .limit(10),
    getOwnReferralOverview(actor.authUser.id),
    supabase
      .from('follows')
      .select('follower_id', { count: 'exact', head: true })
      .eq('following_id', actor.authUser.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <DashboardClient
        fullProfile={fullProfile}
        email={actor.authUser.email ?? null}
        initialTab={initialTab}
        followersCount={followersRes.count ?? 0}
        referralOverview={referralOverview}
        myProjects={myProjectsRes.data ?? []}
        myCollaborations={
          myCollaborations as unknown as React.ComponentProps<
            typeof DashboardClient
          >['myCollaborations']
        }
        savedProjects={
          (savedProjectsRes.data ?? []) as unknown as React.ComponentProps<
            typeof DashboardClient
          >['savedProjects']
        }
        achievements={
          (achievementsRes.data ?? []) as unknown as React.ComponentProps<
            typeof DashboardClient
          >['achievements']
        }
        notifications={notificationsRes.data ?? []}
      />
    </div>
  );
}
