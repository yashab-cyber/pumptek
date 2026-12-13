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

  const { id: discussionId } = await context.params;
  if (!uuidSchema.safeParse(discussionId).success) {
    return apiError('Invalid discussion ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'discussions:bookmark',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('discussion_bookmarks')
    .select('discussion_id')
    .eq('discussion_id', discussionId)
    .eq('user_id', actor.authUser.id)
    .maybeSingle();

  if (existing) {
    await supabase
      .from('discussion_bookmarks')
      .delete()
      .eq('discussion_id', discussionId)
      .eq('user_id', actor.authUser.id);
    return apiSuccess({ bookmarked: false });
  }

  const { error } = await supabase.from('discussion_bookmarks').insert({
    discussion_id: discussionId,
    user_id: actor.authUser.id,
  });
  if (error) return apiError('Failed to bookmark discussion.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ bookmarked: true });
}
