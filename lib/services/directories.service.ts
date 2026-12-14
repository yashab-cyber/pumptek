import { createClient } from '@/lib/supabase/server';

export type DeveloperQuery = {
  q?: string;
  tech?: string;
  skill?: string;
  experience?: string;
  availability?: string;
  sort?: 'recent' | 'reputation';
  page: number;
  limit: number;
};

export type CreatorQuery = {
  q?: string;
  availability?: string;
  sort?: 'recent' | 'reputation' | 'launches';
  page: number;
  limit: number;
};

export async function searchDevelopers(input: DeveloperQuery) {
  const supabase = await createClient();

  let query = supabase
    .from('developer_profiles')
    .select(
      `
      user_id, headline, skills, tech_stack, experience_level,
      availability_status, portfolio_url, github_url, open_to_collaborate, updated_at,
      user:users!developer_profiles_user_id_fkey(
        id, username, display_name, avatar_url, bio, is_verified, github_verified_at, x_username, x_url,
        reputation:reputation_scores(total_reputation, level)
      )
    `,
      { count: 'exact' }
    );

  if (input.q) {
    query = query.textSearch('search_vector', input.q, {
      type: 'websearch',
      config: 'english',
    });
  }
  if (input.tech) {
    query = query.contains('tech_stack', [input.tech]);
  }
  if (input.skill) {
    query = query.contains('skills', [input.skill]);
  }
  if (input.experience) {
    query = query.eq('experience_level', input.experience);
  }
  if (input.availability) {
    query = query.eq('availability_status', input.availability);
  }

  query = query.order('updated_at', { ascending: false });

  const from = (input.page - 1) * input.limit;
  const to = from + input.limit - 1;
  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  type DevRow = {
    user_id: string;
    headline: string | null;
    skills: string[];
    tech_stack: string[];
    experience_level: string;
    availability_status: string;
    portfolio_url: string | null;
    github_url: string | null;
    open_to_collaborate: boolean;
    updated_at: string;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      bio: string | null;
      is_verified: boolean;
      github_verified_at: string | null;
      x_username: string | null;
      x_url: string | null;
      reputation: { total_reputation: number; level: number } | null;
    } | null;
  };

  let items = ((data ?? []) as unknown as DevRow[]).filter((row) =>
    Boolean(row.user)
  );
  if (input.sort === 'reputation') {
    items = [...items].sort(
      (a, b) =>
        (b.user?.reputation?.total_reputation ?? 0) -
        (a.user?.reputation?.total_reputation ?? 0)
    );
  }

  return { items, total: count ?? 0 };
}

export async function searchCreators(input: CreatorQuery) {
  const supabase = await createClient();

  let query = supabase
    .from('creator_profiles')
    .select(
      `
      user_id, headline, launch_experience_summary, community_links,
      availability_status, open_to_collaborate, public_launches_count, updated_at,
      user:users!creator_profiles_user_id_fkey(
        id, username, display_name, avatar_url, bio, is_verified, x_username, x_url,
        reputation:reputation_scores(total_reputation, level),
        wallets(address, verification_status, is_public)
      )
    `,
      { count: 'exact' }
    );

  if (input.q) {
    query = query.textSearch('search_vector', input.q, {
      type: 'websearch',
      config: 'english',
    });
  }
  if (input.availability) {
    query = query.eq('availability_status', input.availability);
  }

  if (input.sort === 'launches') {
    query = query.order('public_launches_count', { ascending: false });
  } else {
    query = query.order('updated_at', { ascending: false });
  }

  const from = (input.page - 1) * input.limit;
  const to = from + input.limit - 1;
  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  type CreatorRow = {
    user_id: string;
    headline: string | null;
    launch_experience_summary: string | null;
    community_links: Record<string, string>;
    availability_status: string;
    open_to_collaborate: boolean;
    public_launches_count: number;
    updated_at: string;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      bio: string | null;
      is_verified: boolean;
      x_username: string | null;
      x_url: string | null;
      reputation: { total_reputation: number; level: number } | null;
      wallets: Array<{
        address: string;
        verification_status: string;
        is_public: boolean;
      }>;
    } | null;
  };

  let items = ((data ?? []) as unknown as CreatorRow[]).filter((row) =>
    Boolean(row.user)
  );
  if (input.sort === 'reputation') {
    items = [...items].sort(
      (a, b) =>
        (b.user?.reputation?.total_reputation ?? 0) -
        (a.user?.reputation?.total_reputation ?? 0)
    );
  }

  return { items, total: count ?? 0 };
}

export async function getPublicProfileByUsername(
  username: string,
  viewerId: string | null
) {
  const supabase = await createClient();

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .ilike('username', username)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!user) return null;

  const [
    devRes,
    creatorRes,
    repRes,
    projectsRes,
    walletsRes,
    achievementsRes,
    followersRes,
    viewerFollowRes,
    launchesRes,
  ] = await Promise.all([
    supabase
      .from('developer_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('creator_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('reputation_scores')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('projects')
      .select(
        `
        id, slug, name, tagline, logo_url, tech_stack, dev_status, visibility,
        collaboration_availability, github_verified, is_featured, votes_count,
        followers_count, collaborations_count, comments_count, created_at,
        category:project_categories!projects_category_id_fkey(id, slug, name),
        owner:users!projects_owner_id_fkey(id, username, display_name, avatar_url, is_verified)
      `
      )
      .eq('owner_id', user.id)
      .eq('visibility', 'PUBLIC')
      .eq('moderation_status', 'APPROVED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('wallets')
      .select('id, address, label, verification_status, verified_at')
      .eq('user_id', user.id)
      .eq('is_public', true)
      .eq('verification_status', 'WALLET_SIGNED'),
    supabase
      .from('user_achievements')
      .select('awarded_at, achievement:achievements(slug, name, description, badge_icon, category)')
      .eq('user_id', user.id)
      .order('awarded_at', { ascending: false }),
    supabase
      .from('follows')
      .select('follower_id', { count: 'exact', head: true })
      .eq('following_id', user.id),
    viewerId
      ? supabase
          .from('follows')
          .select('follower_id')
          .eq('follower_id', viewerId)
          .eq('following_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('token_launches')
      .select('id, token_name, token_symbol, launch_status, verification_tier, pump_fun_url')
      .eq('creator_user_id', user.id)
      .eq('is_public', true)
      .eq('agreement_confirmed', true)
      .is('deleted_at', null),
  ]);

  return {
    user,
    developerProfile: devRes.data,
    creatorProfile: creatorRes.data,
    reputation: repRes.data,
    projects: projectsRes.data ?? [],
    publicWallets: walletsRes.data ?? [],
    achievements: achievementsRes.data ?? [],
    followersCount: followersRes.count ?? 0,
    isFollowing: Boolean(viewerFollowRes.data),
    launches: launchesRes.data ?? [],
  };
}
