import { NextResponse, type NextRequest } from 'next/server';
import { REFERRAL_COOKIE_NAME } from '@/lib/services/referrals.service';
import { normalizeReferralCode } from '@/lib/validation/referrals';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalized = normalizeReferralCode(code);
  const targetUrl = new URL('/register', request.url);

  if (normalized) {
    targetUrl.searchParams.set('ref', normalized);
  }

  const response = NextResponse.redirect(targetUrl);
  if (normalized) {
    response.cookies.set(REFERRAL_COOKIE_NAME, normalized, {
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
      sameSite: 'lax',
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
    });
  }

  return response;
}
