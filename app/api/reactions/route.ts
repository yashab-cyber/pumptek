import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { reactionSchema } from '@/lib/validation/community';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'reactions:toggle',
    actor.authUser.id,
    40,
    60_000
  );
  if (limited) return limited;

  const parsed = reactionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError('Invalid reaction payload.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('reactions')
    .select('id')
    .eq('user_id', actor.authUser.id)
    .eq('target_type', parsed.data.targetType)
    .eq('target_id', parsed.data.targetId)
    .eq('emoji', parsed.data.emoji)
    .maybeSingle();

  if (existing) {
    await supabase.from('reactions').delete().eq('id', existing.id);
    return apiSuccess({ active: false });
  }

  const { error } = await supabase.from('reactions').insert({
    user_id: actor.authUser.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    emoji: parsed.data.emoji,
  });

  if (error) return apiError('Failed to toggle reaction.', 'INTERNAL_ERROR', 500);
  return apiSuccess({ active: true });
}
