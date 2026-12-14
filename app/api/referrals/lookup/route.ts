import { apiError, apiSuccess } from '@/lib/security/api-response';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { lookupActiveReferrer } from '@/lib/services/referrals.service';
import { lookupReferralQuerySchema } from '@/lib/validation/referrals';

export async function GET(request: Request) {
  const limited = enforceRateLimit(
    request,
    'referrals:lookup',
    null,
    30,
    60_000
  );
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = lookupReferralQuerySchema.safeParse({
    code: searchParams.get('code') ?? '',
  });
  if (!parsed.success) {
    return apiError(
      'Invalid referral code format.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const referrer = await lookupActiveReferrer(parsed.data.code);
    return apiSuccess({
      valid: Boolean(referrer),
      referralCode: referrer?.referralCode ?? null,
      referrer,
    });
  } catch (err) {
    console.error('[api/referrals/lookup GET]', err);
    return apiError('Failed to verify referral code.', 'INTERNAL_ERROR', 500);
  }
}
