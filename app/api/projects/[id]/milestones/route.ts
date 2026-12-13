import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { projectMilestoneSchema } from '@/lib/validation/projects';
import type { TablesUpdate } from '@/types/database';

const milestonePatchSchema = projectMilestoneSchema.partial().extend({
  milestoneId: uuidSchema,
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: projectId } = await context.params;
  if (!uuidSchema.safeParse(projectId).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'projects:milestones',
    actor.authUser.id,
    25,
    60_000
  );
  if (limited) return limited;

  const parsed = projectMilestoneSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid milestone data.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('id, owner_id')
    .eq('id', projectId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!project) return apiError('Project not found.', 'NOT_FOUND', 404);
  if (project.owner_id !== actor.authUser.id && !actor.isAdmin) {
    return apiError('Only project owners can add milestones.', 'FORBIDDEN', 403);
  }

  const { data, error } = await supabase
    .from('project_milestones')
    .insert({
      project_id: projectId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      target_date: parsed.data.targetDate ?? null,
      status: parsed.data.status,
      completed_at:
        parsed.data.status === 'COMPLETED' ? new Date().toISOString() : null,
    })
    .select('*')
    .single();

  if (error) {
    console.error('[api/projects/[id]/milestones POST]', error.message);
    return apiError('Failed to create milestone.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(data, undefined, 201);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: projectId } = await context.params;
  if (!uuidSchema.safeParse(projectId).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const parsed = milestonePatchSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid milestone update.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('id, owner_id')
    .eq('id', projectId)
    .maybeSingle();

  if (!project) return apiError('Project not found.', 'NOT_FOUND', 404);
  if (project.owner_id !== actor.authUser.id && !actor.isAdmin) {
    return apiError('Forbidden.', 'FORBIDDEN', 403);
  }

  const patch: TablesUpdate<'project_milestones'> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.description !== undefined) {
    patch.description = parsed.data.description;
  }
  if (parsed.data.targetDate !== undefined) {
    patch.target_date = parsed.data.targetDate;
  }
  if (parsed.data.status !== undefined) {
    patch.status = parsed.data.status;
    patch.completed_at =
      parsed.data.status === 'COMPLETED' ? new Date().toISOString() : null;
  }

  const { data, error } = await supabase
    .from('project_milestones')
    .update(patch)
    .eq('id', parsed.data.milestoneId)
    .eq('project_id', projectId)
    .select('*')
    .maybeSingle();

  if (error) {
    return apiError('Failed to update milestone.', 'INTERNAL_ERROR', 500);
  }
  if (!data) {
    return apiError('Milestone not found.', 'NOT_FOUND', 404);
  }

  return apiSuccess(data);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: projectId } = await context.params;
  const parsed = z
    .object({ milestoneId: uuidSchema })
    .safeParse(await request.json().catch(() => null));
  if (!uuidSchema.safeParse(projectId).success || !parsed.success) {
    return apiError('Invalid milestone deletion payload.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('id, owner_id')
    .eq('id', projectId)
    .maybeSingle();

  if (!project) return apiError('Project not found.', 'NOT_FOUND', 404);
  if (project.owner_id !== actor.authUser.id && !actor.isAdmin) {
    return apiError('Forbidden.', 'FORBIDDEN', 403);
  }

  const { error } = await supabase
    .from('project_milestones')
    .delete()
    .eq('id', parsed.data.milestoneId)
    .eq('project_id', projectId);

  if (error) {
    return apiError('Failed to delete milestone.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess({ deleted: true });
}
