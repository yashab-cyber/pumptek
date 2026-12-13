import { z } from 'zod';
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
    'discussions:poll-vote',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const parsed = z
    .object({ optionId: z.string().trim().min(1).max(80) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError('Poll option ID is required.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: discussion } = await supabase
    .from('discussions')
    .select('id, category, poll_options, is_locked')
    .eq('id', discussionId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!discussion) {
    return apiError('Discussion not found.', 'NOT_FOUND', 404);
  }
  if (discussion.category !== 'POLL' || !Array.isArray(discussion.poll_options)) {
    return apiError('This discussion is not an active poll.', 'INVALID_STATE', 400);
  }
  if (discussion.is_locked) {
    return apiError('This poll is locked.', 'INVALID_STATE', 409);
  }

  const validOption = (discussion.poll_options as Array<{ id?: string }>).some(
    (opt) => opt.id === parsed.data.optionId
  );
  if (!validOption) {
    return apiError('Invalid poll option.', 'VALIDATION_ERROR', 400);
  }

  const { error } = await supabase.from('poll_votes').insert({
    discussion_id: discussionId,
    user_id: actor.authUser.id,
    option_id: parsed.data.optionId,
  });

  if (error) {
    if (error.code === '23505') {
      return apiError('You have already voted in this poll.', 'CONFLICT', 409);
    }
    return apiError('Failed to record poll vote.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess({ voted: true, optionId: parsed.data.optionId }, undefined, 201);
}
