import { apiError, apiSuccess } from '@/lib/security/api-response';
import { getCurrentActor, requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import {
  softDeleteProject,
  updateProject,
} from '@/lib/services/projects.service';
import { uuidSchema } from '@/lib/validation/common';
import { projectPatchSchema } from '@/lib/validation/projects';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  try {
    const [{ actor }, supabase] = await Promise.all([
      getCurrentActor(),
      createClient(),
    ]);

    const { data: project, error } = await supabase
      .from('projects')
      .select(
        `
        *,
        category:project_categories!projects_category_id_fkey(id, slug, name),
        owner:users!projects_owner_id_fkey(id, username, display_name, avatar_url, is_verified, github_username)
      `
      )
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!project) {
      return apiError('Project not found.', 'NOT_FOUND', 404);
    }

    const isOwnerOrStaff =
      actor?.authUser.id === project.owner_id || actor?.isModeratorOrAdmin;
    if (
      (project.visibility === 'DRAFT' || project.moderation_status === 'REMOVED') &&
      !isOwnerOrStaff
    ) {
      return apiError('Project not found.', 'NOT_FOUND', 404);
    }

    return apiSuccess(project);
  } catch (err) {
    console.error('[api/projects/[id] GET]', err);
    return apiError('Failed to fetch project.', 'INTERNAL_ERROR', 500);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'projects:update',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = projectPatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      'Invalid project update payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const result = await updateProject(
      id,
      actor.authUser.id,
      actor.isAdmin,
      parsed.data
    );
    if (result === 'NOT_FOUND') {
      return apiError('Project not found.', 'NOT_FOUND', 404);
    }
    if (result === 'FORBIDDEN') {
      return apiError(
        'Only the project owner may update this project.',
        'FORBIDDEN',
        403
      );
    }
    return apiSuccess(result);
  } catch (err) {
    console.error('[api/projects/[id] PATCH]', err);
    return apiError('Failed to update project.', 'INTERNAL_ERROR', 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'projects:delete',
    actor.authUser.id,
    10,
    60_000
  );
  if (limited) return limited;

  try {
    const result = await softDeleteProject(id, actor.authUser.id, actor.isAdmin);
    if (result === 'NOT_FOUND') {
      return apiError('Project not found.', 'NOT_FOUND', 404);
    }
    if (result === 'FORBIDDEN') {
      return apiError(
        'Only the project owner may delete this project.',
        'FORBIDDEN',
        403
      );
    }
    return apiSuccess({ deleted: true, id });
  } catch (err) {
    console.error('[api/projects/[id] DELETE]', err);
    return apiError('Failed to delete project.', 'INTERNAL_ERROR', 500);
  }
}
