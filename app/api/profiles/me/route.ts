import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import {
  getOwnFullProfile,
  updateOwnProfile,
} from '@/lib/services/profiles.service';
import { claimReferralForUser } from '@/lib/services/referrals.service';
import { profileUpdateSchema } from '@/lib/validation/profiles';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  try {
    const profile = await getOwnFullProfile(actor.authUser.id);
    return apiSuccess(profile);
  } catch (err) {
    console.error('[api/profiles/me GET]', err);
    return apiError('Failed to load profile.', 'INTERNAL_ERROR', 500);
  }
}

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'profiles:update',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const rawBody = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      'Invalid profile fields.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    if (parsed.data.referralCode) {
      // Claim before updateOwnProfile flips onboarding_completed = true
      await claimReferralForUser(parsed.data.referralCode);
    }
    const result = await updateOwnProfile(actor.authUser.id, parsed.data);
    return apiSuccess(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      return apiError(
        'That username is already taken. Please choose another.',
        'CONFLICT',
        409
      );
    }
    console.error('[api/profiles/me PATCH]', err);
    return apiError('Failed to update profile.', 'INTERNAL_ERROR', 500);
  }
}
