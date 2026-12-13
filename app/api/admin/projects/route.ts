import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiModeratorOrAdmin } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import type { TablesUpdate } from '@/types/database';

const projectModerationSchema = z.object({
  projectId: uuidSchema,
  isFeatured: z.boolean().optional(),
  moderationStatus: z.enum(['APPROVED', 'FLAGGED', 'REMOVED']).optional(),
  reason: z.string().trim().min(2).max(500).default('Moderator action'),
});

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiModeratorOrAdmin();
  if (errorResponse || !actor) return errorResponse;

  const parsed = projectModerationSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError('Invalid project moderation payload.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from('projects')
    .select('id, is_featured, moderation_status')
    .eq('id', parsed.data.projectId)
    .maybeSingle();

  if (!before) return apiError('Project not found.', 'NOT_FOUND', 404);

  const patch: TablesUpdate<'projects'> = {};
  if (parsed.data.isFeatured !== undefined) {
    patch.is_featured = parsed.data.isFeatured;
  }
  if (parsed.data.moderationStatus !== undefined) {
    patch.moderation_status = parsed.data.moderationStatus;
  }

  const { data: updated, error } = await supabase
    .from('projects')
    .update(patch)
    .eq('id', parsed.data.projectId)
    .select('*')
    .single();

  if (error) return apiError(error.message, 'INTERNAL_ERROR', 500);

  await supabase.from('audit_logs').insert({
    actor_id: actor.authUser.id,
    action: 'moderation_action',
    entity_type: 'project',
    entity_id: parsed.data.projectId,
    before_state: before,
    after_state: {
      is_featured: updated.is_featured,
      moderation_status: updated.moderation_status,
      reason: parsed.data.reason,
    },
  });

  return apiSuccess(updated);
}
