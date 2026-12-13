import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { reportSchema } from '@/lib/validation/community';

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'reports:create',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(
      'Invalid report submission.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: actor.authUser.id,
      target_type: parsed.data.targetType,
      target_id: parsed.data.targetId,
      reason: parsed.data.reason,
      details: parsed.data.details ?? null,
    })
    .select('id, status, created_at')
    .single();

  if (error) {
    console.error('[api/reports POST]', error.message);
    return apiError('Failed to submit report.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(data, undefined, 201);
}
