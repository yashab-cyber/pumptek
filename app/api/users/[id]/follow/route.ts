import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: targetUserId } = await context.params;
  if (!uuidSchema.safeParse(targetUserId).success) {
    return apiError('Invalid user ID.', 'VALIDATION_ERROR', 400);
  }

  if (targetUserId === actor.authUser.id) {
    return apiError('You cannot follow yourself.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'users:follow',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('follows')
    .select('follower_id')
    .eq('follower_id', actor.authUser.id)
    .eq('following_id', targetUserId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', actor.authUser.id)
      .eq('following_id', targetUserId);
    if (error) return apiError('Failed to unfollow user.', 'INTERNAL_ERROR', 500);
    return apiSuccess({ following: false });
  }

  const { error } = await supabase.from('follows').insert({
    follower_id: actor.authUser.id,
    following_id: targetUserId,
  });
  if (error) return apiError('Failed to follow user.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ following: true });
}
