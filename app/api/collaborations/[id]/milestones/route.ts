import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import {
  collaborationMilestoneSchema,
  collaborationUpdateSchema,
} from '@/lib/validation/collaborations';
import type { TablesUpdate } from '@/types/database';
import { z } from 'zod';

const patchMilestoneSchema = collaborationMilestoneSchema.partial().extend({
  milestoneId: uuidSchema,
});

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
    'collaborations:milestones',
    actor.authUser.id,
    25,
    60_000
  );
  if (limited) return limited;

  const raw = await request.json().catch(() => null);
  const parsed = collaborationMilestoneSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError(
      'Invalid milestone fields.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: membership } = await supabase
    .from('collaboration_participants')
    .select('user_id')
    .eq('collaboration_id', collaborationId)
    .eq('user_id', actor.authUser.id)
    .maybeSingle();

  if (!membership) {
    return apiError('Forbidden: participants only.', 'FORBIDDEN', 403);
  }

  const { data, error } = await supabase
    .from('collaboration_milestones')
    .insert({
      collaboration_id: collaborationId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      owner_user_id: parsed.data.ownerUserId ?? actor.authUser.id,
      due_date: parsed.data.dueDate ?? null,
      status: parsed.data.status,
      completed_at:
        parsed.data.status === 'COMPLETED' ? new Date().toISOString() : null,
    })
    .select('*')
    .single();

  if (error) {
    return apiError('Failed to create collaboration milestone.', 'INTERNAL_ERROR', 500);
  }

  await supabase.from('collaboration_activities').insert({
    collaboration_id: collaborationId,
    actor_id: actor.authUser.id,
    action_type: 'MILESTONE_CREATED',
    summary: `Added milestone: ${data.title}`,
  });

  return apiSuccess(data, undefined, 201);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: collaborationId } = await context.params;
  if (!uuidSchema.safeParse(collaborationId).success) {
    return apiError('Invalid collaboration ID.', 'VALIDATION_ERROR', 400);
  }

  const parsed = patchMilestoneSchema.safeParse(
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
  const patch: TablesUpdate<'collaboration_milestones'> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.description !== undefined) {
    patch.description = parsed.data.description;
  }
  if (parsed.data.status !== undefined) {
    patch.status = parsed.data.status;
    patch.completed_at =
      parsed.data.status === 'COMPLETED' ? new Date().toISOString() : null;
  }

  const { data, error } = await supabase
    .from('collaboration_milestones')
    .update(patch)
    .eq('id', parsed.data.milestoneId)
    .eq('collaboration_id', collaborationId)
    .select('*')
    .maybeSingle();

  if (error) {
    return apiError('Failed to update milestone.', 'FORBIDDEN', 403);
  }
  if (!data) {
    return apiError('Milestone not found.', 'NOT_FOUND', 404);
  }

  await supabase.from('collaboration_activities').insert({
    collaboration_id: collaborationId,
    actor_id: actor.authUser.id,
    action_type: 'MILESTONE_UPDATED',
    summary: `Updated milestone "${data.title}" to ${data.status}`,
  });

  return apiSuccess(data);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;
  const { id: collaborationId } = await context.params;
  const parsed = z
    .object({ summary: collaborationUpdateSchema.shape.summary })
    .safeParse(await request.json().catch(() => null));
  if (!uuidSchema.safeParse(collaborationId).success || !parsed.success) {
    return apiError('Invalid update payload.', 'VALIDATION_ERROR', 400);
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
  if (error) return apiError('Forbidden or invalid collaboration.', 'FORBIDDEN', 403);
  return apiSuccess(data, undefined, 201);
}
