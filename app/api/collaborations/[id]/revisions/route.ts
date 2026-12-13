import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import { agreementTermsSchema } from '@/lib/validation/collaborations';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: collaborationId } = await context.params;
  if (!uuidSchema.safeParse(collaborationId).success) {
    return apiError('Invalid collaboration ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'collaborations:revise',
    actor.authUser.id,
    15,
    60_000
  );
  if (limited) return limited;

  const parsed = agreementTermsSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return apiError(
      'Invalid revision payload.',
      'VALIDATION_ERROR',
      400,
      parsed.error.flatten()
    );
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { data: versionId, error } = await supabase.rpc(
    'submit_agreement_revision',
    {
      p_collaboration_id: collaborationId,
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
    const status = error.message.toLowerCase().includes('forbidden') ? 403 : 409;
    return apiError(error.message, status === 403 ? 'FORBIDDEN' : 'INVALID_STATE', status);
  }

  return apiSuccess({ versionId }, undefined, 201);
}
