import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';
import { normalizeReferralCode } from '@/lib/validation/referrals';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from './env';

const REFERRAL_COOKIE_NAME = 'pumptek_ref';

function attachReferralCookie(response: NextResponse, refCode: string | null) {
  if (!refCode) return response;
  response.cookies.set(REFERRAL_COOKIE_NAME, refCode, {
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
  });
  return response;
}

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/onboarding',
  '/projects/new',
  '/collaborations',
  '/messages',
  '/notifications',
  '/admin',
];

function isProtectedPath(pathname: string): boolean {
  if (/^\/projects\/[^/]+\/edit(?:\/|$)/.test(pathname)) {
    return true;
  }
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Refreshes Supabase SSR auth cookies on every request and enforces authentication
 * redirects for private application routes while keeping public discovery open.
 */
export async function updateSession(request: NextRequest) {
  const refCode = normalizeReferralCode(request.nextUrl.searchParams.get('ref'));
  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseConfigured()) {
    return attachReferralCookie(supabaseResponse, refCode);
  }

  const supabase = createServerClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    }
  );

  // Refresh/validate JWT claims immediately after client instantiation.
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims?.sub);

  if (!hasSession && isProtectedPath(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set(
      'redirectTo',
      `${request.nextUrl.pathname}${request.nextUrl.search}`
    );
    return attachReferralCookie(NextResponse.redirect(loginUrl), refCode);
  }

  return attachReferralCookie(supabaseResponse, refCode);
}
