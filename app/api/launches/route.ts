import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { createLaunchSchema } from '@/lib/validation/launches';
import { paginationSchema } from '@/lib/validation/common';

async function checkSolanaMintOnChain(
  mintAddress: string
): Promise<{ checked: boolean; exists: boolean; note: string }> {
  const rpcUrl = process.env.SOLANA_RPC_URL;
  if (!rpcUrl) {
    return {
      checked: false,
      exists: false,
      note: 'SOLANA_RPC_URL not configured; stored as user-submitted or wallet-signed metadata.',
    };
  }

  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getAccountInfo',
        params: [mintAddress, { encoding: 'jsonParsed' }],
      }),
    });
    if (!res.ok) {
      return {
        checked: false,
        exists: false,
        note: `Solana RPC returned HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      result?: { value?: { owner?: string } | null };
    };
    const account = json.result?.value;
    return {
      checked: true,
      exists: Boolean(account),
      note: account
        ? `On-chain account verified (owner: ${account.owner ?? 'unknown'})`
        : 'Mint address returned null account on Solana RPC',
    };
  } catch {
    return {
      checked: false,
      exists: false,
      note: 'Solana RPC request timed out or failed.',
    };
  }
}

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, 'launches:list', null, 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = paginationSchema.safeParse({
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });
  if (!parsed.success) {
    return apiError('Invalid pagination.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const from = (parsed.data.page - 1) * parsed.data.limit;
  const to = from + parsed.data.limit - 1;

  const { data, count, error } = await supabase
    .from('token_launches')
    .select(
      `
      *,
      project:projects!token_launches_project_id_fkey(id, slug, name, tagline),
      creator:users!token_launches_creator_user_id_fkey(id, username, display_name, is_verified)
    `,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .eq('is_public', true)
    .eq('agreement_confirmed', true)
    .in('launch_status', ['APPROVED_BY_COLLABORATORS', 'LAUNCHED', 'GRADUATED'])
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    return apiError('Failed to fetch launches.', 'INTERNAL_ERROR', 500);
  }

  const total = count ?? 0;
  return apiSuccess(data ?? [], {
    page: parsed.data.page,
    limit: parsed.data.limit,
    total,
    hasMore: parsed.data.page * parsed.data.limit < total,
  });
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'launches:create',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const parsed = createLaunchSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid launch payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const input = parsed.data;
  const supabase = await createClient();

  const { data: project } = await supabase
    .from('projects')
    .select('id, owner_id')
    .eq('id', input.projectId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!project) return apiError('Project not found.', 'NOT_FOUND', 404);

  let agreementConfirmed = false;
  let creatorUserId: string = actor.authUser.id;

  if (input.collaborationId) {
    const { data: collab } = await supabase
      .from('collaborations')
      .select('id, status, project_id, participants:collaboration_participants(user_id, role)')
      .eq('id', input.collaborationId)
      .maybeSingle();

    if (!collab || collab.project_id !== input.projectId) {
      return apiError(
        'Linked collaboration does not belong to this project.',
        'VALIDATION_ERROR',
        400
      );
    }

    const parts = (collab.participants ?? []) as Array<{
      user_id: string;
      role: string;
    }>;
    if (!parts.some((p) => p.user_id === actor.authUser.id)) {
      return apiError('Forbidden: not a collaboration participant.', 'FORBIDDEN', 403);
    }

    agreementConfirmed = ['ACCEPTED', 'ACTIVE', 'COMPLETED'].includes(
      collab.status
    );
    if (
      !agreementConfirmed &&
      ['APPROVED_BY_COLLABORATORS', 'LAUNCHED', 'GRADUATED'].includes(
        input.launchStatus
      )
    ) {
      return apiError(
        'Collaboration agreement must be mutually approved before marking launch approved or live.',
        'INVALID_STATE',
        409
      );
    }

    const creatorParticipant = parts.find((p) => p.role === 'CREATOR');
    creatorUserId = creatorParticipant?.user_id ?? actor.authUser.id;
  } else {
    if (project.owner_id !== actor.authUser.id) {
      return apiError(
        'Only the project owner or an approved collaboration participant can register a launch.',
        'FORBIDDEN',
        403
      );
    }
    // Solo owner self-launch still marks agreement_confirmed true only if owner explicitly launches solo
    agreementConfirmed = input.launchStatus !== 'PLANNING';
  }

  let verificationTier: 'USER_SUBMITTED' | 'WALLET_SIGNED' | 'ONCHAIN_VERIFIED' =
    'USER_SUBMITTED';
  const evidence: Record<string, unknown> = {
    source: 'user_submission',
    note: input.descriptionNote ?? null,
  };

  if (input.creatorWallet) {
    const { data: signedWallet } = await supabase
      .from('wallets')
      .select('id, address, verified_at')
      .eq('user_id', creatorUserId)
      .eq('address', input.creatorWallet)
      .eq('verification_status', 'WALLET_SIGNED')
      .maybeSingle();

    if (signedWallet) {
      verificationTier = 'WALLET_SIGNED';
      evidence.wallet_verified_at = signedWallet.verified_at;
    }
  }

  if (input.mintAddress) {
    const rpcCheck = await checkSolanaMintOnChain(input.mintAddress);
    evidence.onchain_check = rpcCheck;
    if (rpcCheck.checked && rpcCheck.exists) {
      verificationTier = 'ONCHAIN_VERIFIED';
    }
  }

  const { data: launch, error } = await supabase
    .from('token_launches')
    .insert({
      project_id: input.projectId,
      collaboration_id: input.collaborationId ?? null,
      submitted_by: actor.authUser.id,
      creator_user_id: creatorUserId,
      token_name: input.tokenName,
      token_symbol: input.tokenSymbol,
      mint_address: input.mintAddress ?? null,
      network: input.network,
      pump_fun_url: input.pumpFunUrl ?? null,
      creator_wallet: input.creatorWallet ?? null,
      launch_date: input.launchDate ?? null,
      launch_status: input.launchStatus,
      verification_tier: verificationTier,
      verification_evidence: evidence as unknown as Record<string, never>,
      is_public: agreementConfirmed ? input.isPublic : false,
      agreement_confirmed: agreementConfirmed,
      token_metadata: {
        descriptionNote: input.descriptionNote ?? null,
      },
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      return apiError(
        'A launch with that mint address or collaboration already exists.',
        'CONFLICT',
        409
      );
    }
    console.error('[api/launches POST]', error.message);
    return apiError(error.message, 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(launch, undefined, 201);
}
