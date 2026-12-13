import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiAdmin } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const parsed = z
    .object({
      eventId: uuidSchema,
      reason: z.string().trim().min(4).max(400),
    })
    .safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return apiError('Invalid rollback payload.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_rollback_reputation_event', {
    p_event_id: parsed.data.eventId,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return apiError(error.message, 'INVALID_STATE', 400);
  }

  return apiSuccess({ rollbackEventId: data });
}
