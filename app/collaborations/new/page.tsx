import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import {
  ProposalForm,
  type SelectablePartner,
  type SelectableProject,
} from '@/components/collaborations/proposal-form';
import { EmptyState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'New Collaboration Proposal',
};

export const dynamic = 'force-dynamic';

export default async function NewCollaborationPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string; recipientId?: string }>;
}) {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/collaborations/new');
  }

  const params = await searchParams;
  const supabase = await createClient();

  const [projectsRes, partnersRes] = await Promise.all([
    supabase
      .from('projects')
      .select(
        'id, name, owner_id, owner:users!projects_owner_id_fkey(display_name, username)'
      )
      .is('deleted_at', null)
      .in('visibility', ['PUBLIC', 'UNLISTED'])
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('users')
      .select('id, username, display_name, primary_role')
      .is('deleted_at', null)
      .eq('is_suspended', false)
      .neq('id', actor.authUser.id)
      .limit(50),
  ]);

  const projects: SelectableProject[] = (projectsRes.data ?? []).map((p) => {
    const owner = p.owner as {
      display_name: string | null;
      username: string | null;
    } | null;
    return {
      id: p.id,
      name: p.name,
      owner_id: p.owner_id,
      owner_name: owner?.display_name ?? owner?.username ?? 'Builder',
    };
  });

  const partners: SelectablePartner[] = (partnersRes.data ?? []).map((u) => ({
    id: u.id,
    label: u.display_name ?? u.username ?? 'Member',
    role: u.primary_role,
  }));

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Collaboration Proposal
        </p>
        <h1 className="text-3xl font-bold text-foreground">
          Propose a partnership
        </h1>
        <p className="text-sm text-muted">
          Create a structured proposal with clear expectations. Both parties
          must explicitly approve before terms become active.
        </p>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No projects available for proposals yet"
          description="Publish a project first before initiating a collaboration proposal."
          action={
            <Link
              href="/projects/new"
              className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink"
            >
              Publish a project
            </Link>
          }
        />
      ) : (
        <ProposalForm
          projects={projects}
          partners={partners}
          currentUserId={actor.authUser.id}
          defaultProjectId={params.projectId}
          defaultRecipientId={params.recipientId}
        />
      )}
    </div>
  );
}
