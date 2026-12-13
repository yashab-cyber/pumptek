import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiAdmin } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(1000),
  severity: z.enum(['INFO', 'WARNING', 'RELEASE']).default('INFO'),
});

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const parsed = announcementSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError('Invalid announcement fields.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('platform_announcements')
    .insert({
      author_id: actor.authUser.id,
      title: parsed.data.title,
      body: parsed.data.body,
      severity: parsed.data.severity,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) return apiError(error.message, 'INTERNAL_ERROR', 500);
  return apiSuccess(data, undefined, 201);
}
