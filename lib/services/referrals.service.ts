import { createClient } from '@/lib/supabase/server';
import { normalizeReferralCode } from '@/lib/validation/referrals';

export const REFERRAL_COOKIE_NAME = 'pumptek_ref';
export const REFERRAL_REWARD_XP = 5;
export const FOLLOWER_REWARD_XP = 1;

export type ReferrerPreview = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  primaryRole: string;
  referralCode: string;
};

export type ReferralEntryItem = {
  id: string;
  status: string;
  referralCodeUsed: string;
  rewardXp: number;
  createdAt: string;
  completedAt: string | null;
  referredUser: {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    primaryRole: string;
  } | null;
};

export type ReferralOverview = {
  referralCode: string;
  referredBy: ReferrerPreview | null;
  stats: {
    totalInvited: number;
    totalCompleted: number;
    totalPending: number;
    totalXpEarned: number;
  };
  referrals: ReferralEntryItem[];
};

export type ClaimReferralResult = {
  claimed: boolean;
  status?: string;
  reason?: string;
  referrerId?: string;
};

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export function buildReferralLink(baseUrl: string, referralCode: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/register?ref=${encodeURIComponent(referralCode)}`;
}

export function buildShortReferralPath(referralCode: string): string {
  return `/r/${encodeURIComponent(referralCode)}`;
}

/**
 * Resolves an active non-suspended referrer profile by referral code or username.
 * Runs wildcard-safe lookup and exact case-insensitive comparison.
 */
export async function lookupActiveReferrer(
  rawCode: string | null | undefined,
  excludeUserId?: string | null
): Promise<ReferrerPreview | null> {
  const normalized = normalizeReferralCode(rawCode);
  if (!normalized) return null;

  const supabase = await createClient();
  const escaped = escapeLikePattern(normalized);

  const [byCodeRes, byUsernameRes] = await Promise.all([
    supabase
      .from('users')
      .select('id, username, display_name, avatar_url, primary_role, referral_code')
      .eq('referral_code', normalized)
      .is('deleted_at', null)
      .eq('is_suspended', false)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('users')
      .select('id, username, display_name, avatar_url, primary_role, referral_code')
      .ilike('username', escaped)
      .is('deleted_at', null)
      .eq('is_suspended', false)
      .limit(5),
  ]);

  const byCode = byCodeRes.data;
  if (
    byCode &&
    byCode.referral_code.toLowerCase() === normalized &&
    (!excludeUserId || byCode.id !== excludeUserId)
  ) {
    return {
      id: byCode.id,
      username: byCode.username,
      displayName: byCode.display_name,
      avatarUrl: byCode.avatar_url,
      primaryRole: byCode.primary_role,
      referralCode: byCode.referral_code,
    };
  }

  const byUsername = (byUsernameRes.data ?? []).find(
    (u) =>
      u.username?.toLowerCase() === normalized &&
      (!excludeUserId || u.id !== excludeUserId)
  );
  if (!byUsername) return null;

  return {
    id: byUsername.id,
    username: byUsername.username,
    displayName: byUsername.display_name,
    avatarUrl: byUsername.avatar_url,
    primaryRole: byUsername.primary_role,
    referralCode: byUsername.referral_code,
  };
}

/**
 * Atomically claims a referral code for the authenticated caller using `public.claim_referral`.
 * Database RPC enforces single-use, email confirmation, freshness, and self-referral guards.
 */
export async function claimReferralForUser(
  rawCode: string | null | undefined
): Promise<ClaimReferralResult> {
  const normalized = normalizeReferralCode(rawCode);
  if (!normalized) {
    return { claimed: false, reason: 'INVALID_REFERRAL_CODE' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('claim_referral', {
    p_referral_code: normalized,
  });

  if (error) {
    console.error('[referrals.claimReferralForUser]', error);
    return { claimed: false, reason: 'INTERNAL_ERROR' };
  }

  const payload =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};

  return {
    claimed: Boolean(payload.claimed),
    status: typeof payload.status === 'string' ? payload.status : undefined,
    reason: typeof payload.reason === 'string' ? payload.reason : undefined,
    referrerId:
      typeof payload.referrer_id === 'string' ? payload.referrer_id : undefined,
  };
}

/**
 * Loads the authenticated user's referral code, referrer attribution, stats, and invitees.
 */
export async function getOwnReferralOverview(
  userId: string
): Promise<ReferralOverview> {
  const supabase = await createClient();

  const [userRes, referralsRes] = await Promise.all([
    supabase
      .from('users')
      .select('referral_code, referred_by_user_id')
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('referrals')
      .select(
        'id, status, referral_code_used, reward_points, reward_xp, created_at, completed_at, referred_user_id'
      )
      .eq('referrer_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (userRes.error) throw new Error(userRes.error.message);
  if (referralsRes.error) throw new Error(referralsRes.error.message);

  const referralRows = referralsRes.data ?? [];
  const profileIds = new Set<string>();
  if (userRes.data?.referred_by_user_id) {
    profileIds.add(userRes.data.referred_by_user_id);
  }
  for (const row of referralRows) {
    profileIds.add(row.referred_user_id);
  }

  const profilesById = new Map<
    string,
    {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      primary_role: string;
      referral_code: string;
    }
  >();

  if (profileIds.size > 0) {
    const { data: profiles } = await supabase
      .from('users')
      .select(
        'id, username, display_name, avatar_url, primary_role, referral_code'
      )
      .in('id', Array.from(profileIds));

    for (const profile of profiles ?? []) {
      profilesById.set(profile.id, profile);
    }
  }

  const referrerRow = userRes.data?.referred_by_user_id
    ? profilesById.get(userRes.data.referred_by_user_id)
    : null;

  const referrals: ReferralEntryItem[] = referralRows.map((row) => {
    const u = profilesById.get(row.referred_user_id);
    return {
      id: row.id,
      status: row.status,
      referralCodeUsed: row.referral_code_used,
      rewardXp: row.reward_xp,
      createdAt: row.created_at,
      completedAt: row.completed_at,
      referredUser: u
        ? {
            id: u.id,
            username: u.username,
            displayName: u.display_name,
            avatarUrl: u.avatar_url,
            primaryRole: u.primary_role,
          }
        : null,
    };
  });

  const totalCompleted = referralRows.filter(
    (row) => row.status === 'COMPLETED'
  ).length;
  const totalPending = referralRows.filter(
    (row) => row.status === 'PENDING'
  ).length;
  const totalXpEarned = referralRows
    .filter((row) => row.status === 'COMPLETED')
    .reduce((sum, row) => sum + row.reward_xp, 0);

  return {
    referralCode: userRes.data?.referral_code ?? '',
    referredBy: referrerRow
      ? {
          id: referrerRow.id,
          username: referrerRow.username,
          displayName: referrerRow.display_name,
          avatarUrl: referrerRow.avatar_url,
          primaryRole: referrerRow.primary_role,
          referralCode: referrerRow.referral_code,
        }
      : null,
    stats: {
      totalInvited: referralRows.length,
      totalCompleted,
      totalPending,
      totalXpEarned,
    },
    referrals,
  };
}
