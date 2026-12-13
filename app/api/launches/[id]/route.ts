import { apiError, apiSuccess } from '@/lib/security/api-response';
import { getCurrentActor, requireApiActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { patchLaunchSchema } from '@/lib/validation/launches';
import type { TablesUpdate } from '@/types/database';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid launch ID.', 'VALIDATION_ERROR', 400);
  }

  const [{ actor }, supabase] = await Promise.all([
    getCurrentActor(),
    createClient(),
  ]);

  const { data: launch, error } = await supabase
    .from('token_launches')
    .select(
      `
      *,
      project:projects!token_launches_project_id_fkey(id, slug, name, tagline, owner_id),
      creator:users!token_launches_creator_user_id_fkey(id, username, display_name, is_verified)
    `
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) return apiError('Failed to load launch.', 'INTERNAL_ERROR', 500);
  if (!launch) return apiError('Launch not found.', 'NOT_FOUND', 404);

  const projectOwnerId = (launch.project as { owner_id?: string } | null)
    ?.owner_id;
  const authorizedPrivate =
    actor &&
    (actor.authUser.id === launch.submitted_by ||
      actor.authUser.id === launch.creator_user_id ||
      actor.authUser.id === projectOwnerId ||
      actor.isModeratorOrAdmin);

  if (!launch.is_public && !authorizedPrivate) {
    return apiError('Launch not found.', 'NOT_FOUND', 404);
  }

  return apiSuccess(launch);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid launch ID.', 'VALIDATION_ERROR', 400);
  }

  const parsed = patchLaunchSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid launch update.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const patch: TablesUpdate<'token_launches'> = {};
  if (parsed.data.tokenName !== undefined) patch.token_name = parsed.data.tokenName;
  if (parsed.data.tokenSymbol !== undefined) {
    patch.token_symbol = parsed.data.tokenSymbol;
  }
  if (parsed.data.mintAddress !== undefined) {
    patch.mint_address = parsed.data.mintAddress;
  }
  if (parsed.data.pumpFunUrl !== undefined) {
    patch.pump_fun_url = parsed.data.pumpFunUrl;
  }
  if (parsed.data.creatorWallet !== undefined) {
    patch.creator_wallet = parsed.data.creatorWallet;
  }
  if (parsed.data.launchStatus !== undefined) {
    patch.launch_status = parsed.data.launchStatus;
  }
  if (parsed.data.isPublic !== undefined) {
    patch.is_public = parsed.data.isPublic;
  }

  const { data, error } = await supabase
    .from('token_launches')
    .update(patch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) return apiError(error.message, 'FORBIDDEN', 403);
  if (!data) return apiError('Launch not found or forbidden.', 'NOT_FOUND', 404);
  return apiSuccess(data);
}
