import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { searchCreators } from '@/lib/services/directories.service';
import { paginationSchema } from '@/lib/validation/common';

const querySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  availability: z
    .enum(['OPEN', 'LIMITED', 'BUSY', 'NOT_AVAILABLE'])
    .optional(),
  sort: z.enum(['recent', 'reputation', 'launches']).default('reputation'),
});

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, 'creators:list', null, 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: searchParams.get('q') ?? undefined,
    availability: searchParams.get('availability') ?? undefined,
    sort: searchParams.get('sort') ?? undefined,
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return apiError(
      'Invalid creator filter parameters.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const { items, total } = await searchCreators(parsed.data);
    return apiSuccess(items, {
      page: parsed.data.page,
      limit: parsed.data.limit,
      total,
      hasMore: parsed.data.page * parsed.data.limit < total,
    });
  } catch (err) {
    console.error('[api/creators GET]', err);
    return apiError('Failed to search creators.', 'INTERNAL_ERROR', 500);
  }
}
