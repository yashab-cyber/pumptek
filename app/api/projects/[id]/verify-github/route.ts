import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

function parseGitHubRepo(rawUrl: string): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com')
    ) {
      return null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/, '');
    if (!owner || !repo) return null;
    return { owner, repo };
  } catch {
    return null;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: projectId } = await context.params;
  if (!uuidSchema.safeParse(projectId).success) {
    return apiError('Invalid project ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'projects:verify-github',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const supabase = await createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('id, owner_id, github_url, github_verified')
    .eq('id', projectId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!project) return apiError('Project not found.', 'NOT_FOUND', 404);
  if (project.owner_id !== actor.authUser.id && !actor.isAdmin) {
    return apiError('Only the project owner can verify repository ownership.', 'FORBIDDEN', 403);
  }

  if (!project.github_url) {
    return apiError('Add a GitHub repository URL to the project first.', 'VALIDATION_ERROR', 400);
  }

  const parsedRepo = parseGitHubRepo(project.github_url);
  if (!parsedRepo) {
    return apiError(
      'Repository URL must be an https://github.com/<owner>/<repo> link.',
      'VALIDATION_ERROR',
      400
    );
  }

  const verifiedGithubUser = actor.profile?.github_username;
  if (!verifiedGithubUser || !actor.profile?.github_verified_at) {
    return apiError(
      'Sign in or link your account with GitHub OAuth before verifying repository ownership.',
      'INVALID_STATE',
      409
    );
  }

  if (verifiedGithubUser.toLowerCase() !== parsedRepo.owner.toLowerCase()) {
    return apiError(
      `Repository owner "${parsedRepo.owner}" does not match your verified GitHub account "${verifiedGithubUser}".`,
      'FORBIDDEN',
      403
    );
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'PumpTek-Verifier',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const ghRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(
      parsedRepo.owner
    )}/${encodeURIComponent(parsedRepo.repo)}`,
    { headers }
  ).catch(() => null);

  if (!ghRes) {
    return apiError(
      'Could not reach GitHub API right now to confirm repository existence.',
      'INTERNAL_ERROR',
      503
    );
  }

  if (ghRes.status === 404) {
    return apiError(
      'Public GitHub repository not found at that URL.',
      'NOT_FOUND',
      404
    );
  }

  if (!ghRes.ok) {
    return apiError(
      'GitHub API verification is currently unavailable (rate limit or configuration). Set GITHUB_TOKEN for higher limits.',
      'SERVER_CONFIG_REQUIRED',
      503
    );
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return apiError(
      'Server-side repository verification persistence requires SUPABASE_SERVICE_ROLE_KEY.',
      'SERVER_CONFIG_REQUIRED',
      503
    );
  }

  const { error: updateErr } = await adminClient
    .from('projects')
    .update({ github_verified: true })
    .eq('id', projectId);

  if (updateErr) {
    console.error('[verify-github]', updateErr.message);
    return apiError('Failed to save GitHub verification status.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess({ verified: true, repository: `${parsedRepo.owner}/${parsedRepo.repo}` });
}
