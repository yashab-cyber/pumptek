import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { listUserCollaborations } from '@/lib/services/collaborations.service';
import { createClient } from '@/lib/supabase/server';
import { createCollaborationSchema } from '@/lib/validation/collaborations';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  try {
    const items = await listUserCollaborations(actor.authUser.id);
    return apiSuccess(items);
  } catch (err) {
    console.error('[api/collaborations GET]', err);
    return apiError('Failed to load collaborations.', 'INTERNAL_ERROR', 500);
  }
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'collaborations:create',
    actor.authUser.id,
    10,
    300_000
  );
  if (limited) return limited;

  const parsed = createCollaborationSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid collaboration proposal payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { data: collaborationId, error } = await supabase.rpc(
    'create_collaboration_proposal',
    {
      p_project_id: input.projectId,
      p_recipient_id: input.recipientId,
      p_initiator_role: input.initiatorRole,
      p_recipient_role: input.recipientRole,
      p_title: input.title,
      p_proposal_description: input.proposalDescription,
      p_partnership_objective: input.partnershipObjective,
      p_proposed_responsibilities: input.proposedResponsibilities,
      p_launch_strategy: input.launchStrategy ?? undefined,
      p_expected_contributions: input.expectedContributions ?? undefined,
      p_proposed_token_allocation: input.proposedTokenAllocation ?? undefined,
      p_revenue_sharing_terms: input.revenueSharingTerms ?? undefined,
      p_development_responsibilities:
        input.developmentResponsibilities ?? undefined,
      p_community_responsibilities:
        input.communityResponsibilities ?? undefined,
      p_timeline: input.timeline ?? undefined,
      p_conditions: input.conditions ?? undefined,
      p_additional_agreements: input.additionalAgreements ?? undefined,
    }
  );

  if (error) {
    return apiError(error.message, 'INVALID_STATE', 400);
  }

  return apiSuccess({ id: collaborationId }, undefined, 201);
}
