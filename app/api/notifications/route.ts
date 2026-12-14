import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', actor.authUser.id)
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    return apiError('Failed to fetch notifications.', 'INTERNAL_ERROR', 500);
  }
  return apiSuccess(data ?? []);
}

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const parsed = z
    .object({
      notificationId: uuidSchema.optional(),
      markAll: z.boolean().optional(),
    })
    .safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return apiError('Invalid notification update.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  if (parsed.data.notificationId) {
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('id', parsed.data.notificationId)
      .eq('user_id', actor.authUser.id);

    if (error) {
      return apiError('Failed to update notification.', 'INTERNAL_ERROR', 500);
    }
  } else {
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('user_id', actor.authUser.id)
      .is('read_at', null);

    if (error) {
      return apiError('Failed to update notifications.', 'INTERNAL_ERROR', 500);
    }
  }

  return apiSuccess({ updated: true });
}
