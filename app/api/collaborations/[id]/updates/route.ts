import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { collaborationUpdateSchema } from '@/lib/validation/collaborations';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: collaborationId } = await context.params;
  if (!uuidSchema.safeParse(collaborationId).success) {
    return apiError('Invalid collaboration ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'collaborations:updates',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  const parsed = collaborationUpdateSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid update summary.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('collaboration_activities')
    .insert({
      collaboration_id: collaborationId,
      actor_id: actor.authUser.id,
      action_type: 'PROGRESS_UPDATE',
      summary: parsed.data.summary,
    })
    .select('*')
    .single();

  if (error) {
    return apiError(
      'Only collaboration participants can post updates.',
      'FORBIDDEN',
      403
    );
  }

  return apiSuccess(data, undefined, 201);
}
