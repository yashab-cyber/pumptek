import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { LaunchForm } from '@/components/launches/launch-form';
import { EmptyState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Register Launch',
};

export const dynamic = 'force-dynamic';

export default async function NewLaunchPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string; collaborationId?: string }>;
}) {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/launches/new');
  }

  const params = await searchParams;
  const supabase = await createClient();

  const [ownedProjectsRes, collabMembershipsRes] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name')
      .eq('owner_id', actor.authUser.id)
      .is('deleted_at', null),
    supabase
      .from('collaboration_participants')
      .select(
        'collaboration:collaborations(id, title, project_id, status, project:projects(id, name))'
      )
      .eq('user_id', actor.authUser.id),
  ]);

  const projectMap = new Map<string, { id: string; name: string }>();
  for (const p of ownedProjectsRes.data ?? []) {
    projectMap.set(p.id, p);
  }

  const collaborations: Array<{
    id: string;
    title: string;
    project_id: string;
    status: string;
  }> = [];

  for (const row of collabMembershipsRes.data ?? []) {
    const c = row.collaboration as {
      id: string;
      title: string;
      project_id: string;
      status: string;
      project: { id: string; name: string } | null;
    } | null;
    if (c) {
      collaborations.push({
        id: c.id,
        title: c.title,
        project_id: c.project_id,
        status: c.status,
      });
      if (c.project) projectMap.set(c.project.id, c.project);
    }
  }

  const projects = Array.from(projectMap.values());

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Assisted Pump.fun Launch
        </p>
        <h1 className="mt-2 text-3xl font-bold text-foreground">
          Register a token launch record
        </h1>
        <p className="mt-2 text-sm text-muted">
          Link a Pump.fun token URL or Solana mint address to an existing
          technology project and mutually approved collaboration.
        </p>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No eligible projects yet"
          description="Publish a technology project or join a collaboration before registering a launch record."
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
        <LaunchForm
          projects={projects}
          collaborations={collaborations}
          defaultProjectId={params.projectId}
          defaultCollaborationId={params.collaborationId}
        />
      )}
    </div>
  );
}
