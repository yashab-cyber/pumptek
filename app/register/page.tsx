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
  title: 'Join PumpTek',
};

export const dynamic = 'force-dynamic';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { actor } = await getCurrentActor();
  if (actor) {
    redirect('/dashboard');
  }

  const params = await searchParams;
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
        mode="register"
        redirectTo="/onboarding"
        initialReferralCode={initialReferralCode}
        initialReferrer={initialReferrer}
      />
    </div>
  );
}
