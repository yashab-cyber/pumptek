import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { toggleProjectRelation } from '@/lib/services/projects.service';
import { uuidSchema } from '@/lib/validation/common';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'projects:bookmark',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  try {
    const result = await toggleProjectRelation(
      'project_bookmarks',
      id,
      actor.authUser.id
    );
    return apiSuccess({ bookmarked: result.active });
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      return apiError('Project not found.', 'NOT_FOUND', 404);
    }
    console.error('[api/projects/[id]/bookmark POST]', err);
    return apiError('Failed to toggle bookmark.', 'INTERNAL_ERROR', 500);
  }
}
