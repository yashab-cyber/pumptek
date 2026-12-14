import { NextResponse, type NextRequest } from 'next/server';
import { REFERRAL_COOKIE_NAME } from '@/lib/services/referrals.service';
import { createClient } from '@/lib/supabase/server';
import { normalizeReferralCode } from '@/lib/validation/referrals';

function safeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

const TERMINAL_CLAIM_REASONS = new Set([
  'ALREADY_REFERRED',
  'NOT_ELIGIBLE_EXISTING_ACCOUNT',
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeRedirectPath(searchParams.get('redirectTo'));
  const refCode =
    normalizeReferralCode(searchParams.get('ref')) ??
    normalizeReferralCode(request.cookies.get(REFERRAL_COOKIE_NAME)?.value);

  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Missing authorization code.')}`
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(error.message)}`
    );
  }

  let shouldClearReferralCookie = false;
  let destination = `${origin}${next}`;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    if (refCode) {
      const { data: claimData } = await supabase.rpc('claim_referral', {
        p_referral_code: refCode,
      });
      const claimObj =
        claimData && typeof claimData === 'object' && !Array.isArray(claimData)
          ? (claimData as Record<string, unknown>)
          : {};
      if (
        claimObj.claimed === true ||
        (typeof claimObj.reason === 'string' &&
          TERMINAL_CLAIM_REASONS.has(claimObj.reason))
      ) {
        shouldClearReferralCookie = true;
      }
    }

    const { data: profile } = await supabase
      .from('users')
      .select('onboarding_completed')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.onboarding_completed) {
      shouldClearReferralCookie = true;
    } else if (profile && !profile.onboarding_completed) {
      destination = `${origin}/onboarding`;
    }
  }

  const response = NextResponse.redirect(destination);
  if (shouldClearReferralCookie) {
    response.cookies.delete(REFERRAL_COOKIE_NAME);
  }
  return response;
}
