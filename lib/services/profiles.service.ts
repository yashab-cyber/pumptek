import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import { parseXAccountInput } from '@/lib/validation/common';
import type { ProfileUpdateInput } from '@/lib/validation/profiles';

export type FullOwnProfile = {
  user: Tables<'users'> | null;
  developerProfile: Tables<'developer_profiles'> | null;
  creatorProfile: Tables<'creator_profiles'> | null;
  reputation: Tables<'reputation_scores'> | null;
  wallets: Tables<'wallets'>[];
};

export async function getOwnFullProfile(userId: string): Promise<FullOwnProfile> {
  const supabase = await createClient();

  const [userRes, devRes, creatorRes, repRes, walletsRes] = await Promise.all([
    supabase.from('users').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('developer_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('creator_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('reputation_scores')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (userRes.error) throw new Error(userRes.error.message);

  return {
    user: userRes.data,
    developerProfile: devRes.data,
    creatorProfile: creatorRes.data,
    reputation: repRes.data,
    wallets: walletsRes.data ?? [],
  };
}

export async function updateOwnProfile(
  userId: string,
  input: ProfileUpdateInput
): Promise<{
  user: Tables<'users'>;
  developerProfile: Tables<'developer_profiles'> | null;
  creatorProfile: Tables<'creator_profiles'> | null;
}> {
  const supabase = await createClient();

  // Preserve elevated roles (ADMIN / MODERATOR) if user already holds one
  const { data: existing } = await supabase
    .from('users')
    .select('primary_role')
    .eq('id', userId)
    .maybeSingle();

  const effectivePrimaryRole =
    existing?.primary_role === 'ADMIN' || existing?.primary_role === 'MODERATOR'
      ? existing.primary_role
      : input.primaryRole;

  const isDev = input.isDeveloper || input.primaryRole === 'DEVELOPER';
  const isCreator = input.isCreator || input.primaryRole === 'CREATOR';

  const hasXUpdate =
    input.xAccount !== undefined || input.creatorProfile?.xUrl !== undefined;
  const resolvedX = hasXUpdate
    ? parseXAccountInput(
        input.xAccount !== undefined ? input.xAccount : input.creatorProfile?.xUrl
      )
    : null;

  const { data: updatedUser, error: userErr } = await supabase
    .from('users')
    .upsert(
      {
        id: userId,
        username: input.username,
        display_name: input.displayName,
        bio: input.bio ?? null,
        avatar_url: input.avatarUrl ?? null,
        website_url: input.websiteUrl ?? null,
        ...(resolvedX
          ? {
              x_username: resolvedX.xUsername,
              x_url: resolvedX.xUrl,
            }
          : {}),
        primary_role: effectivePrimaryRole,
        is_developer: isDev,
        is_creator: isCreator,
        onboarding_completed: input.onboardingCompleted ?? true,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (userErr) {
    if (userErr.code === '23505') {
      throw new Error('USERNAME_TAKEN');
    }
    throw new Error(userErr.message);
  }

  let developerProfile: Tables<'developer_profiles'> | null = null;
  if (isDev && input.developerProfile) {
    const dev = input.developerProfile;
    const { data, error } = await supabase
      .from('developer_profiles')
      .upsert(
        {
          user_id: userId,
          headline: dev.headline ?? null,
          skills: dev.skills,
          tech_stack: dev.techStack,
          experience_level: dev.experienceLevel,
          availability_status: dev.availabilityStatus,
          preferred_categories: dev.preferredCategories,
          portfolio_url: dev.portfolioUrl ?? null,
          github_url: dev.githubUrl ?? null,
          open_to_collaborate: dev.openToCollaborate,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    developerProfile = data;
  }

  let creatorProfile: Tables<'creator_profiles'> | null = null;
  if (isCreator && input.creatorProfile) {
    const cr = input.creatorProfile;
    const communityLinks: Record<string, string> = {};
    const effectiveXUrl = resolvedX ? resolvedX.xUrl : updatedUser.x_url;
    if (effectiveXUrl) communityLinks.x = effectiveXUrl;
    if (cr.telegramUrl) communityLinks.telegram = cr.telegramUrl;
    if (cr.discordUrl) communityLinks.discord = cr.discordUrl;

    const { data, error } = await supabase
      .from('creator_profiles')
      .upsert(
        {
          user_id: userId,
          headline: cr.headline ?? null,
          launch_experience_summary: cr.launchExperienceSummary ?? null,
          availability_status: cr.availabilityStatus,
          preferred_categories: cr.preferredCategories,
          open_to_collaborate: cr.openToCollaborate,
          community_links: communityLinks,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    creatorProfile = data;
  }

  return {
    user: updatedUser,
    developerProfile,
    creatorProfile,
  };
}
