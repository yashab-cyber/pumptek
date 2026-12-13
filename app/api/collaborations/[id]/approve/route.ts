import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { approveVersionSchema } from '@/lib/validation/collaborations';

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
    'collaborations:approve',
    actor.authUser.id,
    15,
    60_000
  );
  if (limited) return limited;

  const parsed = approveVersionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid approval payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: status, error } = await supabase.rpc('approve_agreement_version', {
    p_collaboration_id: collaborationId,
    p_version_id: parsed.data.versionId,
    p_note: parsed.data.note ?? undefined,
  });

  if (error) {
    const code = error.message.toLowerCase().includes('forbidden')
      ? 403
      : 409;
    return apiError(error.message, code === 403 ? 'FORBIDDEN' : 'INVALID_STATE', code);
  }

  return apiSuccess({ status });
}
