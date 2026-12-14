import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { getOwnReferralOverview } from '@/lib/services/referrals.service';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  try {
    const overview = await getOwnReferralOverview(actor.authUser.id);
    return apiSuccess(overview);
  } catch (err) {
    console.error('[api/referrals GET]', err);
    return apiError('Failed to load referral overview.', 'INTERNAL_ERROR', 500);
  }
}
