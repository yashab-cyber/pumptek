import { createClient } from '@/lib/supabase/server';

export const REPUTATION_RULES = {
  version: 'v1.1',
  events: [
    {
      eventType: 'PROJECT_PUBLISHED',
      points: 25,
      xp: 25,
      cap: 'Once per published project',
      description: 'Publishing a real, public technology project.',
    },
    {
      eventType: 'COLLABORATION_COMPLETED',
      points: 50,
      xp: 50,
      cap: 'Once per required participant per completed collaboration',
      description: 'Completing a mutually approved collaboration.',
    },
    {
      eventType: 'MILESTONE_COMPLETED',
      points: 15,
      xp: 15,
      cap: 'Once per collaboration milestone',
      description: 'Delivering a tracked milestone inside an active collaboration.',
    },
    {
      eventType: 'REFERRAL_COMPLETED',
      points: 5,
      xp: 5,
      cap: 'Once per verified joined referral',
      description: 'Referring a new verified member who joins PumpTek.',
    },
    {
      eventType: 'DISCUSSION_PUBLISHED',
      points: 5,
      xp: 5,
      cap: 'Max 3 per day',
      description: 'Starting constructive community discussions or Q&As.',
    },
    {
      eventType: 'COMMENT_PUBLISHED',
      points: 2,
      xp: 2,
      cap: 'Max 5 per day',
      description: 'Contributing helpful replies and feedback.',
    },
    {
      eventType: 'FOLLOWER_GAINED',
      points: 1,
      xp: 1,
      cap: 'Once per unique follower',
      description: 'Gaining an active follower on your PumpTek profile.',
    },
  ],
  excluded: [
    'Project upvotes do not grant XP or reputation.',
    'Token price, trading volume, and market cap never increase reputation.',
    'Reputation cannot be purchased or transferred.',
    'Self-referrals and unconfirmed or repeated follow/unfollow toggles do not award XP.',
  ],
} as const;

export function calculateLevelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 25)) + 1;
}

export type LeaderboardCategory =
  | 'top_developers'
  | 'top_creators'
  | 'top_projects'
  | 'top_collaborators'
  | 'rising_stars'
  | 'community_contributors'
  | 'monthly_champions';

export type LeaderboardPeriod = 'weekly' | 'monthly' | 'all_time';

export type LeaderboardEntry = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  score: number;
  secondaryMetric: string;
  badge: string;
};

export async function getLeaderboard(params: {
  category: LeaderboardCategory;
  period: LeaderboardPeriod;
  limit?: number;
}): Promise<LeaderboardEntry[]> {
  const supabase = await createClient();
  const limit = Math.min(params.limit ?? 50, 50);

  if (params.category === 'top_projects') {
    const { data, error } = await supabase
      .from('projects')
      .select(
        `
        id, slug, name, dev_status, votes_count, collaborations_count,
        owner:users!projects_owner_id_fkey(display_name, username)
      `
      )
      .is('deleted_at', null)
      .eq('visibility', 'PUBLIC')
      .eq('moderation_status', 'APPROVED')
      .order('votes_count', { ascending: false })
      .order('collaborations_count', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);

    return (data ?? []).map((p) => {
      const owner = p.owner as {
        display_name: string | null;
        username: string | null;
      } | null;
      return {
        id: p.id,
        title: p.name,
        subtitle: `by ${owner?.display_name ?? owner?.username ?? 'Builder'}`,
        href: `/projects/${p.slug}`,
        score: p.votes_count + p.collaborations_count * 3,
        secondaryMetric: `${p.votes_count} votes · ${p.collaborations_count} collabs`,
        badge: p.dev_status,
      };
    });
  }

  const orderColumn =
    params.category === 'monthly_champions' || params.period === 'monthly'
      ? 'monthly_points'
      : params.period === 'weekly'
        ? 'weekly_points'
        : 'total_reputation';

  const { data, error } = await supabase
    .from('reputation_scores')
    .select(
      `
      user_id, total_reputation, total_xp, level, weekly_points, monthly_points,
      user:users!reputation_scores_user_id_fkey(
        id, username, display_name, primary_role, is_developer, is_creator, created_at, is_suspended, deleted_at
      )
    `
    )
    .gt(orderColumn, 0)
    .order(orderColumn, { ascending: false })
    .limit(100);

  if (error) throw new Error(error.message);

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

  type ScoreRow = {
    user_id: string;
    total_reputation: number;
    total_xp: number;
    level: number;
    weekly_points: number;
    monthly_points: number;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      primary_role: string;
      is_developer: boolean;
      is_creator: boolean;
      created_at: string;
      is_suspended: boolean;
      deleted_at: string | null;
    } | null;
  };

  const rows = ((data ?? []) as unknown as ScoreRow[]).filter(
    (r) => r.user && !r.user.is_suspended && !r.user.deleted_at
  );

  const filtered = rows.filter((r) => {
    const u = r.user!;
    if (params.category === 'top_developers') {
      return u.is_developer || u.primary_role === 'DEVELOPER';
    }
    if (params.category === 'top_creators') {
      return u.is_creator || u.primary_role === 'CREATOR';
    }
    if (params.category === 'rising_stars') {
      return new Date(u.created_at).getTime() >= thirtyDaysAgo;
    }
    return true;
  });

  return filtered.slice(0, limit).map((r) => {
    const u = r.user!;
    const score =
      orderColumn === 'monthly_points'
        ? r.monthly_points
        : orderColumn === 'weekly_points'
          ? r.weekly_points
          : r.total_reputation;

    return {
      id: u.id,
      title: u.display_name ?? u.username ?? 'Member',
      subtitle: u.username ? `@${u.username}` : u.primary_role,
      href: u.username ? `/u/${u.username}` : '/leaderboard',
      score,
      secondaryMetric: `Level ${r.level} · ${r.total_xp} XP`,
      badge: u.primary_role,
    };
  });
}
