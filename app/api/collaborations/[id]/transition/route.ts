import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { collaborationTransitionSchema } from '@/lib/validation/collaborations';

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
    'collaborations:transition',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const parsed = collaborationTransitionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid transition payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: status, error } = await supabase.rpc(
    'transition_collaboration_status',
    {
      p_collaboration_id: collaborationId,
      p_next_status: parsed.data.nextStatus,
      p_reason: parsed.data.reason ?? undefined,
    }
  );

  if (error) {
    const code = error.message.toLowerCase().includes('forbidden') ? 403 : 409;
    return apiError(error.message, code === 403 ? 'FORBIDDEN' : 'INVALID_STATE', code);
  }

  return apiSuccess({ status });
}
