import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { verifySolanaSignature } from '@/lib/security/solana';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { walletVerifySchema } from '@/lib/validation/launches';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'wallets:verify',
    actor.authUser.id,
    10,
    60_000
  );
  if (limited) return limited;

  const parsed = walletVerifySchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid signature verification payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: challenge, error: fetchErr } = await supabase
    .from('wallet_verifications')
    .select('*')
    .eq('nonce', parsed.data.nonce)
    .eq('user_id', actor.authUser.id)
    .eq('wallet_address', parsed.data.address)
    .maybeSingle();

  if (fetchErr) {
    return apiError('Failed to retrieve wallet challenge.', 'INTERNAL_ERROR', 500);
  }
  if (!challenge) {
    return apiError('Wallet verification challenge not found.', 'NOT_FOUND', 404);
  }
  if (challenge.consumed_at) {
    return apiError(
      'Verification nonce has already been used (replay rejected).',
      'CONFLICT',
      409
    );
  }
  if (new Date(challenge.expires_at).getTime() <= Date.now()) {
    return apiError(
      'Verification challenge has expired. Request a new challenge.',
      'CONFLICT',
      409
    );
  }

  const valid = verifySolanaSignature({
    address: parsed.data.address,
    message: challenge.message,
    signature: parsed.data.signature,
  });

  if (!valid) {
    return apiError(
      'Ed25519 signature verification failed for this address and challenge message.',
      'UNAUTHORIZED',
      401
    );
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return apiError(
      'Signature verified, but persisting verified status requires SUPABASE_SERVICE_ROLE_KEY in server environment.',
      'SERVER_CONFIG_REQUIRED',
      503
    );
  }

  const now = new Date().toISOString();

  // Atomically consume nonce first to prevent concurrent replay
  const { data: consumed, error: consumeErr } = await adminClient
    .from('wallet_verifications')
    .update({ consumed_at: now })
    .eq('id', challenge.id)
    .is('consumed_at', null)
    .select('id')
    .maybeSingle();

  if (consumeErr || !consumed) {
    return apiError(
      'Verification nonce was already consumed.',
      'CONFLICT',
      409
    );
  }

  const { data: wallet, error: upsertErr } = await adminClient
    .from('wallets')
    .upsert(
      {
        user_id: actor.authUser.id,
        chain: 'SOLANA',
        address: parsed.data.address,
        label: parsed.data.label ?? null,
        is_public: parsed.data.isPublic,
        verification_status: 'WALLET_SIGNED',
        verified_at: now,
      },
      { onConflict: 'user_id,chain,address' }
    )
    .select('*')
    .single();

  if (upsertErr) {
    if (upsertErr.code === '23505') {
      return apiError(
        'This Solana wallet is already verified on another PumpTek account.',
        'CONFLICT',
        409
      );
    }
    console.error('[api/wallets/verify] upsert failed:', upsertErr.message);
    return apiError('Failed to save verified wallet.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(wallet);
}
