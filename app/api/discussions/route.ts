import { randomUUID } from 'node:crypto';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import {
  createDiscussionSchema,
  discussionQuerySchema,
} from '@/lib/validation/community';

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, 'discussions:list', null, 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = discussionQuerySchema.safeParse({
    q: searchParams.get('q') ?? undefined,
    category: searchParams.get('category') ?? undefined,
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return apiError(
      'Invalid discussion query.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const supabase = await createClient();
  let query = supabase
    .from('discussions')
    .select(
      `
      *,
      author:users!discussions_author_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
    `,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .eq('moderation_status', 'APPROVED');

  if (parsed.data.category) {
    query = query.eq('category', parsed.data.category);
  }
  if (parsed.data.q) {
    query = query.textSearch('search_vector', parsed.data.q, {
      type: 'websearch',
      config: 'english',
    });
  }

  const from = (parsed.data.page - 1) * parsed.data.limit;
  const to = from + parsed.data.limit - 1;
  const { data, count, error } = await query
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    return apiError('Failed to fetch discussions.', 'INTERNAL_ERROR', 500);
  }

  const total = count ?? 0;
  return apiSuccess(data ?? [], {
    page: parsed.data.page,
    limit: parsed.data.limit,
    total,
    hasMore: parsed.data.page * parsed.data.limit < total,
  });
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'discussions:create',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const parsed = createDiscussionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid discussion payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  if (parsed.data.category === 'ANNOUNCEMENT' && !actor.isModeratorOrAdmin) {
    return apiError(
      'Only moderators or administrators can post platform announcements.',
      'FORBIDDEN',
      403
    );
  }

  const pollJson =
    parsed.data.category === 'POLL' && parsed.data.pollOptions
      ? parsed.data.pollOptions.map((label) => ({
          id: randomUUID(),
          label,
        }))
      : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('discussions')
    .insert({
      author_id: actor.authUser.id,
      category: parsed.data.category,
      title: parsed.data.title,
      body: parsed.data.body,
      project_id: parsed.data.projectId ?? null,
      launch_id: parsed.data.launchId ?? null,
      poll_options: pollJson,
    })
    .select('*')
    .single();

  if (error) {
    return apiError(error.message, 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(data, undefined, 201);
}
