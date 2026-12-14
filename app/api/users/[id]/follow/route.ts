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

  const [targetRes, blockRes] = await Promise.all([
    supabase
      .from('users')
      .select('id')
      .eq('id', targetUserId)
      .is('deleted_at', null)
      .eq('is_suspended', false)
      .maybeSingle(),
    supabase
      .from('user_blocks')
      .select('blocker_id')
      .or(
        `and(blocker_id.eq.${actor.authUser.id},blocked_id.eq.${targetUserId}),and(blocker_id.eq.${targetUserId},blocked_id.eq.${actor.authUser.id})`
      )
      .limit(1)
      .maybeSingle(),
  ]);

  if (!targetRes.data) {
    return apiError('User not found or unavailable.', 'NOT_FOUND', 404);
  }
  if (blockRes.data) {
    return apiError('Cannot follow a blocked user.', 'FORBIDDEN', 403);
  }

  const { error } = await supabase.from('follows').insert({
    follower_id: actor.authUser.id,
    following_id: targetUserId,
  });
  if (error && error.code !== '23505') {
    return apiError('Failed to follow user.', 'INTERNAL_ERROR', 500);
  }
  return apiSuccess({ following: true });
}
