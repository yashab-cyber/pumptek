import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiAdmin } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import type { TablesUpdate } from '@/types/database';

const userAdminActionSchema = z.object({
  userId: uuidSchema,
  isSuspended: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  primaryRole: z
    .enum(['COMMUNITY', 'DEVELOPER', 'CREATOR', 'MODERATOR', 'ADMIN'])
    .optional(),
  reason: z.string().trim().min(3).max(500).default('Admin action'),
});

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const parsed = userAdminActionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid admin user update payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const input = parsed.data;
  if (input.userId === actor.authUser.id && input.isSuspended === true) {
    return apiError('Administrators cannot suspend themselves.', 'CONFLICT', 409);
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from('users')
    .select('id, primary_role, is_suspended, is_verified')
    .eq('id', input.userId)
    .maybeSingle();

  if (!before) return apiError('User not found.', 'NOT_FOUND', 404);

  const patch: TablesUpdate<'users'> = {};
  if (input.isSuspended !== undefined) patch.is_suspended = input.isSuspended;
  if (input.isVerified !== undefined) patch.is_verified = input.isVerified;
  if (input.primaryRole !== undefined) patch.primary_role = input.primaryRole;

  const { data: updated, error } = await supabase
    .from('users')
    .update(patch)
    .eq('id', input.userId)
    .select('*')
    .single();

  if (error) {
    return apiError(error.message, 'INTERNAL_ERROR', 500);
  }

  await supabase.from('audit_logs').insert({
    actor_id: actor.authUser.id,
    action: input.primaryRole ? 'role_change' : 'account_admin_update',
    entity_type: 'user',
    entity_id: input.userId,
    before_state: before,
    after_state: {
      primary_role: updated.primary_role,
      is_suspended: updated.is_suspended,
      is_verified: updated.is_verified,
      reason: input.reason,
    },
  });

  return apiSuccess(updated);
}
