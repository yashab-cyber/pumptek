import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { getCollaborationDetail } from '@/lib/services/collaborations.service';
import { uuidSchema } from '@/lib/validation/common';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid collaboration ID.', 'VALIDATION_ERROR', 400);
  }

  try {
    const detail = await getCollaborationDetail(
      id,
      actor.authUser.id,
      actor.isModeratorOrAdmin
    );
    if (!detail) {
      return apiError('Collaboration not found.', 'NOT_FOUND', 404);
    }
    if (detail === 'FORBIDDEN') {
      return apiError(
        'Only collaboration participants may access this workspace.',
        'FORBIDDEN',
        403
      );
    }
    return apiSuccess(detail);
  } catch (err) {
    console.error('[api/collaborations/[id] GET]', err);
    return apiError('Failed to load collaboration.', 'INTERNAL_ERROR', 500);
  }
}
