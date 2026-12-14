import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { ProjectCardItem } from './projects.service';

export type HomeOverviewData = {
  infraError: string | null;
  stats: {
    projectsCount: number;
    developersCount: number;
    creatorsCount: number;
    collaborationsCount: number;
    launchesCount: number;
  };
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    severity: string;
    created_at: string;
  }>;
  featuredProjects: ProjectCardItem[];
  trendingProjects: ProjectCardItem[];
  recentProjects: ProjectCardItem[];
  featuredDevelopers: Array<{
    user_id: string;
    headline: string | null;
    tech_stack: string[];
    availability_status: string;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      is_verified: boolean;
    } | null;
  }>;
  featuredCreators: Array<{
    user_id: string;
    headline: string | null;
    availability_status: string;
    public_launches_count: number;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      is_verified: boolean;
    } | null;
  }>;
  recentDiscussions: Array<{
    id: string;
    title: string;
    category: string;
    comments_count: number;
    created_at: string;
    author: {
      username: string | null;
      display_name: string | null;
    } | null;
  }>;
  leaderboardPreview: Array<{
    user_id: string;
    total_reputation: number;
    level: number;
    user: {
      username: string | null;
      display_name: string | null;
      primary_role: string;
    } | null;
  }>;
};

const HOME_PROJECT_SELECT = `
  id, slug, name, tagline, logo_url, tech_stack, dev_status, visibility,
  collaboration_availability, github_verified, is_featured, votes_count,
  followers_count, collaborations_count, comments_count, created_at,
  category:project_categories!projects_category_id_fkey(id, slug, name),
  owner:users!projects_owner_id_fkey(id, username, display_name, avatar_url, is_verified)
`;

export async function getHomeOverview(): Promise<HomeOverviewData> {
  const empty: HomeOverviewData = {
    infraError: null,
    stats: {
      projectsCount: 0,
      developersCount: 0,
      creatorsCount: 0,
      collaborationsCount: 0,
      launchesCount: 0,
    },
    announcements: [],
    featuredProjects: [],
    trendingProjects: [],
    recentProjects: [],
    featuredDevelopers: [],
    featuredCreators: [],
    recentDiscussions: [],
    leaderboardPreview: [],
  };

  if (!isSupabaseConfigured()) {
    return {
      ...empty,
      infraError:
        'Supabase configuration is missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  try {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const [
      projCountRes,
      devCountRes,
      creatorCountRes,
      collabCountRes,
      launchCountRes,
      announcementsRes,
      featuredRes,
      trendingRes,
      recentRes,
      devsRes,
      creatorsRes,
      discussionsRes,
      leaderboardRes,
    ] = await Promise.all([
      supabase
        .from('projects')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null)
        .eq('visibility', 'PUBLIC')
        .eq('moderation_status', 'APPROVED'),
      supabase
        .from('developer_profiles')
        .select('user_id', { count: 'exact', head: true }),
      supabase
        .from('creator_profiles')
        .select('user_id', { count: 'exact', head: true }),
      supabase
        .from('collaborations')
        .select('id', { count: 'exact', head: true })
        .eq('is_public', true)
        .in('status', ['ACCEPTED', 'ACTIVE', 'COMPLETED']),
      supabase
        .from('token_launches')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null)
        .eq('is_public', true)
        .eq('agreement_confirmed', true),
      supabase
        .from('platform_announcements')
        .select('id, title, body, severity, created_at')
        .eq('is_active', true)
        .lte('starts_at', nowIso)
        .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
        .order('starts_at', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1),
      supabase
        .from('projects')
        .select(HOME_PROJECT_SELECT)
        .is('deleted_at', null)
        .eq('visibility', 'PUBLIC')
        .eq('moderation_status', 'APPROVED')
        .eq('is_featured', true)
        .order('votes_count', { ascending: false })
        .limit(3),
      supabase
        .from('projects')
        .select(HOME_PROJECT_SELECT)
        .is('deleted_at', null)
        .eq('visibility', 'PUBLIC')
        .eq('moderation_status', 'APPROVED')
        .order('votes_count', { ascending: false })
        .order('collaborations_count', { ascending: false })
        .limit(3),
      supabase
        .from('projects')
        .select(HOME_PROJECT_SELECT)
        .is('deleted_at', null)
        .eq('visibility', 'PUBLIC')
        .eq('moderation_status', 'APPROVED')
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('developer_profiles')
        .select(
          `
          user_id, headline, tech_stack, availability_status,
          user:users!developer_profiles_user_id_fkey(id, username, display_name, avatar_url, is_verified)
        `
        )
        .eq('open_to_collaborate', true)
        .order('updated_at', { ascending: false })
        .limit(4),
      supabase
        .from('creator_profiles')
        .select(
          `
          user_id, headline, availability_status, public_launches_count,
          user:users!creator_profiles_user_id_fkey(id, username, display_name, avatar_url, is_verified)
        `
        )
        .eq('open_to_collaborate', true)
        .order('updated_at', { ascending: false })
        .limit(4),
      supabase
        .from('discussions')
        .select(
          `
          id, title, category, comments_count, created_at,
          author:users!discussions_author_id_fkey(username, display_name)
        `
        )
        .is('deleted_at', null)
        .eq('moderation_status', 'APPROVED')
        .order('created_at', { ascending: false })
        .limit(4),
      supabase
        .from('reputation_scores')
        .select(
          `
          user_id, total_reputation, level,
          user:users!reputation_scores_user_id_fkey(username, display_name, primary_role)
        `
        )
        .gt('total_reputation', 0)
        .order('total_reputation', { ascending: false })
        .limit(5),
    ]);

    if (projCountRes.error) {
      return {
        ...empty,
        infraError: `Database query failed: ${projCountRes.error.message}`,
      };
    }

    return {
      infraError: null,
      stats: {
        projectsCount: projCountRes.count ?? 0,
        developersCount: devCountRes.count ?? 0,
        creatorsCount: creatorCountRes.count ?? 0,
        collaborationsCount: collabCountRes.count ?? 0,
        launchesCount: launchCountRes.count ?? 0,
      },
      announcements: announcementsRes.data ?? [],
      featuredProjects: (featuredRes.data ?? []) as unknown as ProjectCardItem[],
      trendingProjects: (trendingRes.data ?? []) as unknown as ProjectCardItem[],
      recentProjects: (recentRes.data ?? []) as unknown as ProjectCardItem[],
      featuredDevelopers:
        (devsRes.data ?? []) as unknown as HomeOverviewData['featuredDevelopers'],
      featuredCreators:
        (creatorsRes.data ?? []) as unknown as HomeOverviewData['featuredCreators'],
      recentDiscussions:
        (discussionsRes.data ?? []) as unknown as HomeOverviewData['recentDiscussions'],
      leaderboardPreview:
        (leaderboardRes.data ?? []) as unknown as HomeOverviewData['leaderboardPreview'],
    };
  } catch (err) {
    console.error('[home.service] getHomeOverview error:', err);
    return {
      ...empty,
      infraError: 'Unable to connect to Supabase data services right now.',
    };
  }
}
