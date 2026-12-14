import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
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

const deleteNotificationsSchema = z
  .object({
    notificationId: uuidSchema.optional(),
    clearAll: z.boolean().optional(),
    clearRead: z.boolean().optional(),
  })
  .refine(
    (v) =>
      Boolean(v.notificationId) || v.clearAll === true || v.clearRead === true,
    { message: 'Specify notificationId, clearRead, or clearAll.' }
  );

export async function DELETE(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'notifications:delete',
    actor.authUser.id,
    60,
    60_000
  );
  if (limited) return limited;

  const parsed = deleteNotificationsSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Specify notificationId, clearRead, or clearAll.',
      'VALIDATION_ERROR',
      400
    );
  }

  const supabase = await createClient();

  if (parsed.data.notificationId) {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', parsed.data.notificationId)
      .eq('user_id', actor.authUser.id);

    if (error) {
      return apiError('Failed to clear notification.', 'INTERNAL_ERROR', 500);
    }
  } else if (parsed.data.clearRead) {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', actor.authUser.id)
      .not('read_at', 'is', null);

    if (error) {
      return apiError(
        'Failed to clear read notifications.',
        'INTERNAL_ERROR',
        500
      );
    }
  } else {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', actor.authUser.id);

    if (error) {
      return apiError('Failed to clear notifications.', 'INTERNAL_ERROR', 500);
    }
  }

  return apiSuccess({ deleted: true });
}
