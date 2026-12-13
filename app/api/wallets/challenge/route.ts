import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import {
  buildWalletVerificationMessage,
  generateVerificationNonce,
} from '@/lib/security/solana';
import { createClient } from '@/lib/supabase/server';
import { walletChallengeSchema } from '@/lib/validation/launches';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'wallets:challenge',
    actor.authUser.id,
    10,
    60_000
  );
  if (limited) return limited;

  const parsed = walletChallengeSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid Solana public address.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60_000);
  const nonce = generateVerificationNonce();
  const domain = new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  ).host;

  const message = buildWalletVerificationMessage({
    domain,
    userId: actor.authUser.id,
    address: parsed.data.address,
    nonce,
    issuedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('wallet_verifications')
    .insert({
      user_id: actor.authUser.id,
      wallet_address: parsed.data.address,
      nonce,
      message,
      expires_at: expiresAt.toISOString(),
    })
    .select('id, nonce, message, expires_at, wallet_address')
    .single();

  if (error) {
    console.error('[api/wallets/challenge POST]', error.message);
    return apiError('Failed to issue verification challenge.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(data, undefined, 201);
}
