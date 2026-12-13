import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { createCommentSchema } from '@/lib/validation/community';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'comments:create',
    actor.authUser.id,
    25,
    60_000
  );
  if (limited) return limited;

  const parsed = createCommentSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid comment payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const payload = {
    author_id: actor.authUser.id,
    parent_id: parsed.data.parentId ?? null,
    body: parsed.data.body,
    project_id:
      parsed.data.targetType === 'project' ? parsed.data.targetId : null,
    discussion_id:
      parsed.data.targetType === 'discussion' ? parsed.data.targetId : null,
    launch_id:
      parsed.data.targetType === 'launch' ? parsed.data.targetId : null,
  };

  const { data, error } = await supabase
    .from('comments')
    .insert(payload)
    .select(
      `
      id, body, parent_id, created_at, author_id,
      author:users!comments_author_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
    `
    )
    .single();

  if (error) {
    console.error('[api/comments POST]', error.message);
    return apiError('Failed to create comment.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(data, undefined, 201);
}
