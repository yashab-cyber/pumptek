import { createClient } from '@/lib/supabase/server';

export async function listUserCollaborations(userId: string) {
  const supabase = await createClient();

  const { data: memberships, error: memErr } = await supabase
    .from('collaboration_participants')
    .select('collaboration_id, role, public_publication_consent')
    .eq('user_id', userId);

  if (memErr) throw new Error(memErr.message);
  const collabIds = (memberships ?? []).map((m) => m.collaboration_id);
  if (collabIds.length === 0) return [];

  const { data, error } = await supabase
    .from('collaborations')
    .select(
      `
      *,
      project:projects!collaborations_project_id_fkey(id, slug, name, category_id, owner_id),
      participants:collaboration_participants(
        user_id, role, is_required_approver, public_publication_consent,
        user:users!collaboration_participants_user_id_fkey(id, username, display_name, avatar_url, primary_role)
      )
    `
    )
    .in('id', collabIds)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getCollaborationDetail(
  collaborationId: string,
  viewerId: string,
  isModeratorOrAdmin: boolean
) {
  const supabase = await createClient();

  const { data: collab, error } = await supabase
    .from('collaborations')
    .select(
      `
      *,
      project:projects!collaborations_project_id_fkey(id, slug, name, tagline, owner_id, github_url, demo_url),
      participants:collaboration_participants(
        user_id, role, is_required_approver, public_publication_consent, joined_at,
        user:users!collaboration_participants_user_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
      )
    `
    )
    .eq('id', collaborationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!collab) return null;

  const isParticipant = (collab.participants ?? []).some(
    (p: { user_id: string }) => p.user_id === viewerId
  );

  if (!isParticipant && !isModeratorOrAdmin) {
    return 'FORBIDDEN' as const;
  }

  const [versionsRes, milestonesRes, activitiesRes, launchRes] =
    await Promise.all([
      supabase
        .from('agreement_versions')
        .select(
          `
          *,
          author:users!agreement_versions_author_id_fkey(id, username, display_name),
          approvals:agreement_approvals(user_id, approved_at, note)
        `
        )
        .eq('collaboration_id', collaborationId)
        .order('version_number', { ascending: false }),
      supabase
        .from('collaboration_milestones')
        .select(
          `
          *,
          owner:users!collaboration_milestones_owner_user_id_fkey(id, username, display_name)
        `
        )
        .eq('collaboration_id', collaborationId)
        .order('created_at', { ascending: true }),
      supabase
        .from('collaboration_activities')
        .select(
          `
          *,
          actor:users!collaboration_activities_actor_id_fkey(id, username, display_name)
        `
        )
        .eq('collaboration_id', collaborationId)
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('token_launches')
        .select('*')
        .eq('collaboration_id', collaborationId)
        .is('deleted_at', null)
        .maybeSingle(),
    ]);

  return {
    collaboration: collab,
    versions: versionsRes.data ?? [],
    milestones: milestonesRes.data ?? [],
    activities: activitiesRes.data ?? [],
    linkedLaunch: launchRes.data ?? null,
  };
}
