import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { walletPatchSchema } from '@/lib/validation/launches';
import type { TablesUpdate } from '@/types/database';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('wallets')
    .select('*')
    .eq('user_id', actor.authUser.id)
    .order('created_at', { ascending: false });

  if (error) return apiError('Failed to fetch wallets.', 'INTERNAL_ERROR', 500);
  return apiSuccess(data ?? []);
}

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const parsed = walletPatchSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError('Invalid wallet update.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const patch: TablesUpdate<'wallets'> = {};
  if (parsed.data.isPublic !== undefined) patch.is_public = parsed.data.isPublic;
  if (parsed.data.isPrimary !== undefined) {
    patch.is_primary = parsed.data.isPrimary;
  }
  if (parsed.data.label !== undefined) patch.label = parsed.data.label;

  const { data, error } = await supabase
    .from('wallets')
    .update(patch)
    .eq('id', parsed.data.walletId)
    .eq('user_id', actor.authUser.id)
    .select('*')
    .maybeSingle();

  if (error) return apiError('Failed to update wallet.', 'INTERNAL_ERROR', 500);
  if (!data) return apiError('Wallet not found.', 'NOT_FOUND', 404);
  return apiSuccess(data);
}

export async function DELETE(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const parsed = z
    .object({ walletId: uuidSchema })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError('Invalid walletId.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('wallets')
    .delete()
    .eq('id', parsed.data.walletId)
    .eq('user_id', actor.authUser.id);

  if (error) return apiError('Failed to remove wallet.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ deleted: true });
}
