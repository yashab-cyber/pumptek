import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { publicationConsentSchema } from '@/lib/validation/collaborations';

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
    'collaborations:consent',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const parsed = publicationConsentSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError('Invalid consent value.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: isPublic, error } = await supabase.rpc(
    'set_collaboration_publication_consent',
    {
      p_collaboration_id: collaborationId,
      p_consent: parsed.data.consent,
    }
  );

  if (error) {
    const code = error.message.toLowerCase().includes('forbidden') ? 403 : 409;
    return apiError(error.message, code === 403 ? 'FORBIDDEN' : 'INVALID_STATE', code);
  }

  return apiSuccess({ isPublic });
}
