import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import {
  createProject,
  searchProjects,
} from '@/lib/services/projects.service';
import {
  projectMutationSchema,
  projectQuerySchema,
} from '@/lib/validation/projects';

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, 'projects:list', null, 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = projectQuerySchema.safeParse({
    q: searchParams.get('q') ?? undefined,
    category: searchParams.get('category') ?? undefined,
    tech: searchParams.get('tech') ?? undefined,
    devStatus: searchParams.get('devStatus') ?? undefined,
    availability: searchParams.get('availability') ?? undefined,
    sort: searchParams.get('sort') ?? undefined,
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return apiError(
      'Invalid query parameters.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const { items, total } = await searchProjects(parsed.data);
    return apiSuccess(items, {
      page: parsed.data.page,
      limit: parsed.data.limit,
      total,
      hasMore: parsed.data.page * parsed.data.limit < total,
    });
  } catch (err) {
    console.error('[api/projects GET]', err);
    return apiError('Failed to search projects.', 'INTERNAL_ERROR', 500);
  }
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'projects:create',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = projectMutationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      'Invalid project payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const project = await createProject(actor.authUser.id, parsed.data);
    return apiSuccess(project, undefined, 201);
  } catch (err) {
    console.error('[api/projects POST]', err);
    return apiError('Failed to create project.', 'INTERNAL_ERROR', 500);
  }
}
