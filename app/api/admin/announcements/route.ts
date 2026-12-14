import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import {
  requireApiAdmin,
  requireApiModeratorOrAdmin,
} from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { uuidSchema } from '@/lib/validation/common';
import { createClient } from '@/lib/supabase/server';
import type { TablesUpdate } from '@/types/database';

const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(120, 'Title must be 120 characters or fewer'),
  body: z
    .string()
    .trim()
    .min(3, 'Message must be at least 3 characters')
    .max(1000, 'Message must be 1000 characters or fewer'),
  severity: z.enum(['INFO', 'WARNING', 'RELEASE']).default('INFO'),
});

const updateAnnouncementSchema = z
  .object({
    id: uuidSchema,
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(120)
      .optional(),
    body: z
      .string()
      .trim()
      .min(3, 'Message must be at least 3 characters')
      .max(1000)
      .optional(),
    severity: z.enum(['INFO', 'WARNING', 'RELEASE']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.title !== undefined ||
      v.body !== undefined ||
      v.severity !== undefined ||
      v.isActive !== undefined,
    { message: 'Provide at least one announcement field to update' }
  );

export async function GET() {
  const { actor, errorResponse } = await requireApiModeratorOrAdmin();
  if (errorResponse || !actor) return errorResponse;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('platform_announcements')
    .select('*')
    .order('is_active', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return apiError(error.message, 'INTERNAL_ERROR', 500);
  return apiSuccess(data ?? []);
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'admin:announcements:post',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const parsed = createAnnouncementSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid announcement fields.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();

  // Trigger `platform_announcements_archive_previous` automatically moves any previously active
  // announcement to logs (`is_active = false`), and `platform_announcements_notify_users` notifies
  // all active users.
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

  await supabase.from('audit_logs').insert({
    actor_id: actor.authUser.id,
    action: 'announcement_publish',
    entity_type: 'platform_announcement',
    entity_id: data.id,
    after_state: {
      title: data.title,
      severity: data.severity,
      is_active: data.is_active,
    },
  });

  return apiSuccess(data, undefined, 201);
}

export async function PATCH(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'admin:announcements:patch',
    actor.authUser.id,
    30,
    60_000
  );
  if (limited) return limited;

  const parsed = updateAnnouncementSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid announcement update payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from('platform_announcements')
    .select('*')
    .eq('id', parsed.data.id)
    .maybeSingle();

  if (!before) {
    return apiError('Announcement not found.', 'NOT_FOUND', 404);
  }

  const patch: TablesUpdate<'platform_announcements'> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.body !== undefined) patch.body = parsed.data.body;
  if (parsed.data.severity !== undefined) patch.severity = parsed.data.severity;
  if (parsed.data.isActive !== undefined) patch.is_active = parsed.data.isActive;

  const { data: updated, error } = await supabase
    .from('platform_announcements')
    .update(patch)
    .eq('id', parsed.data.id)
    .select('*')
    .single();

  if (error) return apiError(error.message, 'INTERNAL_ERROR', 500);

  await supabase.from('audit_logs').insert({
    actor_id: actor.authUser.id,
    action: 'announcement_update',
    entity_type: 'platform_announcement',
    entity_id: updated.id,
    before_state: {
      title: before.title,
      body: before.body,
      severity: before.severity,
      is_active: before.is_active,
    },
    after_state: {
      title: updated.title,
      body: updated.body,
      severity: updated.severity,
      is_active: updated.is_active,
    },
  });

  return apiSuccess(updated);
}

export async function DELETE(request: Request) {
  const { actor, errorResponse } = await requireApiAdmin();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'admin:announcements:delete',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const url = new URL(request.url);
  const queryId = url.searchParams.get('id');
  const rawBody = queryId ? null : await request.json().catch(() => null);
  const candidateId =
    queryId ??
    (rawBody && typeof rawBody === 'object' && 'id' in rawBody
      ? (rawBody as { id?: unknown }).id
      : null);

  const parsedId = uuidSchema.safeParse(candidateId);
  if (!parsedId.success) {
    return apiError('Valid announcement id is required.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('platform_announcements')
    .select('*')
    .eq('id', parsedId.data)
    .maybeSingle();

  if (!existing) {
    return apiError('Announcement not found.', 'NOT_FOUND', 404);
  }

  const { error } = await supabase
    .from('platform_announcements')
    .delete()
    .eq('id', parsedId.data);

  if (error) return apiError(error.message, 'INTERNAL_ERROR', 500);

  await supabase.from('audit_logs').insert({
    actor_id: actor.authUser.id,
    action: 'announcement_delete',
    entity_type: 'platform_announcement',
    entity_id: existing.id,
    before_state: {
      title: existing.title,
      body: existing.body,
      severity: existing.severity,
      is_active: existing.is_active,
    },
  });

  return apiSuccess({ deletedId: existing.id });
}
