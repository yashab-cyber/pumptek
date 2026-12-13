import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiModeratorOrAdmin } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

const resolveSchema = z.object({
  reportId: uuidSchema,
  status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().min(2).max(1000),
});

export async function GET() {
  const { actor, errorResponse } = await requireApiModeratorOrAdmin();
  if (errorResponse || !actor) return errorResponse;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reports')
    .select(
      `
      *,
      reporter:users!reports_reporter_id_fkey(id, username, display_name)
    `
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return apiError('Failed to load reports.', 'INTERNAL_ERROR', 500);
  return apiSuccess(data ?? []);
}

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiModeratorOrAdmin();
  if (errorResponse || !actor) return errorResponse;

  const parsed = resolveSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid report resolution payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_resolve_report', {
    p_report_id: parsed.data.reportId,
    p_status: parsed.data.status,
    p_resolution_note: parsed.data.resolutionNote,
  });

  if (error) {
    return apiError(error.message, 'INVALID_STATE', 400);
  }

  return apiSuccess({ resolved: true });
}
