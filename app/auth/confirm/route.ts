import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { REFERRAL_COOKIE_NAME } from '@/lib/services/referrals.service';
import { createClient } from '@/lib/supabase/server';
import { normalizeReferralCode } from '@/lib/validation/referrals';

function safeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/onboarding';
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = safeRedirectPath(searchParams.get('next'));
  const refCode =
    normalizeReferralCode(searchParams.get('ref')) ??
    normalizeReferralCode(request.cookies.get(REFERRAL_COOKIE_NAME)?.value);

  const redirectTo = request.nextUrl.clone();
  redirectTo.searchParams.delete('token_hash');
  redirectTo.searchParams.delete('type');
  redirectTo.searchParams.delete('next');
  redirectTo.searchParams.delete('ref');

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      let clearCookie = false;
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
          claimObj.reason === 'ALREADY_REFERRED' ||
          claimObj.reason === 'NOT_ELIGIBLE_EXISTING_ACCOUNT'
        ) {
          clearCookie = true;
        }
      }
      redirectTo.pathname = next;
      const response = NextResponse.redirect(redirectTo);
      if (clearCookie) {
        response.cookies.delete(REFERRAL_COOKIE_NAME);
      }
      return response;
    }
  }

  redirectTo.pathname = '/login';
  redirectTo.searchParams.set('error', 'Verification link is invalid or expired.');
  return NextResponse.redirect(redirectTo);
}
