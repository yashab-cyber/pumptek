import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { searchDevelopers } from '@/lib/services/directories.service';
import { paginationSchema } from '@/lib/validation/common';

const querySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  tech: z.string().trim().max(40).optional(),
  skill: z.string().trim().max(40).optional(),
  experience: z
    .enum(['BEGINNER', 'INTERMEDIATE', 'SENIOR', 'PRINCIPAL'])
    .optional(),
  availability: z
    .enum(['OPEN', 'LIMITED', 'BUSY', 'NOT_AVAILABLE'])
    .optional(),
  sort: z.enum(['recent', 'reputation']).default('reputation'),
});

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, 'developers:list', null, 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: searchParams.get('q') ?? undefined,
    tech: searchParams.get('tech') ?? undefined,
    skill: searchParams.get('skill') ?? undefined,
    experience: searchParams.get('experience') ?? undefined,
    availability: searchParams.get('availability') ?? undefined,
    sort: searchParams.get('sort') ?? undefined,
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return apiError(
      'Invalid developer filter parameters.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  try {
    const { items, total } = await searchDevelopers(parsed.data);
    return apiSuccess(items, {
      page: parsed.data.page,
      limit: parsed.data.limit,
      total,
      hasMore: parsed.data.page * parsed.data.limit < total,
    });
  } catch (err) {
    console.error('[api/developers GET]', err);
    return apiError('Failed to search developers.', 'INTERNAL_ERROR', 500);
  }
}
