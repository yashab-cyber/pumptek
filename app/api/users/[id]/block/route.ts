import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: blockedId } = await context.params;
  if (!uuidSchema.safeParse(blockedId).success || blockedId === actor.authUser.id) {
    return apiError('Invalid target user ID.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('user_blocks')
    .upsert(
      { blocker_id: actor.authUser.id, blocked_id: blockedId },
      { onConflict: 'blocker_id,blocked_id' }
    );

  if (error) return apiError('Failed to block user.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ blocked: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: blockedId } = await context.params;
  if (!uuidSchema.safeParse(blockedId).success) {
    return apiError('Invalid user ID.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('user_blocks')
    .delete()
    .eq('blocker_id', actor.authUser.id)
    .eq('blocked_id', blockedId);

  if (error) return apiError('Failed to unblock user.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ blocked: false });
}
