import { NextResponse } from 'next/server';
import { apiError } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import {
  claimReferralForUser,
  REFERRAL_COOKIE_NAME,
} from '@/lib/services/referrals.service';
import { claimReferralSchema } from '@/lib/validation/referrals';

const TERMINAL_REASONS = new Set([
  'ALREADY_REFERRED',
  'NOT_ELIGIBLE_EXISTING_ACCOUNT',
]);

function statusForReason(reason: string | undefined): number {
  switch (reason) {
    case 'INVALID_REFERRAL_CODE':
    case 'SELF_REFERRAL_BLOCKED':
      return 400;
    case 'REFERRER_NOT_FOUND':
      return 404;
    case 'REFERRAL_UNAVAILABLE':
    case 'ACCOUNT_UNAVAILABLE':
      return 403;
    case 'ALREADY_REFERRED':
    case 'NOT_ELIGIBLE_EXISTING_ACCOUNT':
    case 'EMAIL_NOT_CONFIRMED':
      return 409;
    default:
      return 500;
  }
}

function messageForReason(reason: string | undefined): string {
  switch (reason) {
    case 'INVALID_REFERRAL_CODE':
      return 'Enter a valid referral code.';
    case 'SELF_REFERRAL_BLOCKED':
      return 'You cannot use your own referral code.';
    case 'REFERRER_NOT_FOUND':
      return 'No active member matches that referral code.';
    case 'REFERRAL_UNAVAILABLE':
    case 'ACCOUNT_UNAVAILABLE':
      return 'This referral cannot be applied to your account.';
    case 'ALREADY_REFERRED':
      return 'Your account already has a referral recorded.';
    case 'NOT_ELIGIBLE_EXISTING_ACCOUNT':
      return 'Referrals can only be applied by newly joined accounts before onboarding completes.';
    case 'EMAIL_NOT_CONFIRMED':
      return 'Please verify your email address before activating a referral.';
    default:
      return 'Unable to claim referral.';
  }
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'referrals:claim',
    actor.authUser.id,
    10,
    60_000
  );
  if (limited) return limited;

  const rawBody = await request.json().catch(() => null);
  const parsed = claimReferralSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      'Invalid referral payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const result = await claimReferralForUser(parsed.data.code);
  if (!result.claimed) {
    const status = statusForReason(result.reason);
    const code =
      status === 400
        ? 'VALIDATION_ERROR'
        : status === 404
          ? 'NOT_FOUND'
          : status === 403
            ? 'FORBIDDEN'
            : status === 409
              ? 'CONFLICT'
              : 'INTERNAL_ERROR';
    const response = apiError(messageForReason(result.reason), code, status, {
      reason: result.reason,
    });
    if (result.reason && TERMINAL_REASONS.has(result.reason)) {
      response.cookies.delete(REFERRAL_COOKIE_NAME);
    }
    return response;
  }

  const response = NextResponse.json({ data: result }, { status: 200 });
  response.cookies.delete(REFERRAL_COOKIE_NAME);
  return response;
}
