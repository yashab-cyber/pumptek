import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import {
  lookupActiveReferrer,
  REFERRAL_COOKIE_NAME,
} from '@/lib/services/referrals.service';
import { normalizeReferralCode } from '@/lib/validation/referrals';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string; ref?: string }>;
}) {
  const { actor } = await getCurrentActor();
  const params = await searchParams;

  if (actor) {
    redirect('/dashboard');
  }

  const cookieStore = await cookies();
  const initialReferralCode =
    normalizeReferralCode(params.ref) ??
    normalizeReferralCode(cookieStore.get(REFERRAL_COOKIE_NAME)?.value) ??
    '';

  const initialReferrer = initialReferralCode
    ? await lookupActiveReferrer(initialReferralCode)
    : null;

  return (
    <div className="mx-auto grid min-h-[75vh] max-w-7xl place-items-center px-4 py-12">
      <AuthForm
        mode="login"
        redirectTo={params.redirectTo}
        initialError={params.error}
        initialReferralCode={initialReferralCode}
        initialReferrer={initialReferrer}
      />
    </div>
  );
}
