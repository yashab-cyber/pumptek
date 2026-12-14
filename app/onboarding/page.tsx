import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { getOwnFullProfile } from '@/lib/services/profiles.service';
import {
  claimReferralForUser,
  getOwnReferralOverview,
  REFERRAL_COOKIE_NAME,
} from '@/lib/services/referrals.service';
import { normalizeReferralCode } from '@/lib/validation/referrals';
import { ProfileEditor } from '@/components/profiles/profile-editor';

export const metadata: Metadata = {
  title: 'Complete Onboarding',
};

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/onboarding');
  }

  const cookieStore = await cookies();
  const cookieRef = normalizeReferralCode(
    cookieStore.get(REFERRAL_COOKIE_NAME)?.value
  );

  let profile = await getOwnFullProfile(actor.authUser.id);
  if (
    cookieRef &&
    profile.user &&
    !profile.user.referred_by_user_id &&
    !profile.user.onboarding_completed
  ) {
    await claimReferralForUser(cookieRef);
    profile = await getOwnFullProfile(actor.authUser.id);
  }

  const referralOverview = await getOwnReferralOverview(actor.authUser.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Welcome to PumpTek
        </p>
        <h1 className="text-3xl font-bold text-foreground">
          Set up your builder or creator profile
        </h1>
        <p className="text-sm text-muted">
          Choose how you participate in the PumpTek network. You can always
          update your profile later from your dashboard.
        </p>
      </div>

      <ProfileEditor
        initial={profile}
        isOnboarding
        initialReferralCode={
          !profile.user?.referred_by_user_id ? (cookieRef ?? '') : ''
        }
        referredBy={referralOverview.referredBy}
      />
    </div>
  );
}
