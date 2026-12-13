import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { getLeaderboard } from '@/lib/services/reputation.service';

const querySchema = z.object({
  category: z
    .enum([
      'top_developers',
      'top_creators',
      'top_projects',
      'top_collaborators',
      'rising_stars',
      'community_contributors',
      'monthly_champions',
    ])
    .default('top_developers'),
  period: z.enum(['weekly', 'monthly', 'all_time']).default('all_time'),
});

export async function GET(request: Request) {
  const limited = enforceRateLimit(
    request,
    'leaderboard:get',
    null,
    120,
    60_000
  );
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    category: searchParams.get('category') ?? undefined,
    period: searchParams.get('period') ?? undefined,
  });
  if (!parsed.success) {
    return apiError('Invalid leaderboard filter.', 'VALIDATION_ERROR', 400);
  }

  try {
    const items = await getLeaderboard(parsed.data);
    return apiSuccess(items);
  } catch (err) {
    console.error('[api/leaderboard GET]', err);
    return apiError('Failed to load leaderboard.', 'INTERNAL_ERROR', 500);
  }
}
