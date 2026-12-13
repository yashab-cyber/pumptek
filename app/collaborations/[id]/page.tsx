import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { getCollaborationDetail } from '@/lib/services/collaborations.service';
import { CollaborationWorkspace } from '@/components/collaborations/collaboration-workspace';
import { ErrorState } from '@/components/ui/states';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: 'Collaboration Workspace',
};

export const dynamic = 'force-dynamic';

export default async function CollaborationDetailPage({ params }: Props) {
  const { id } = await params;
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect(`/login?redirectTo=/collaborations/${id}`);
  }

  const detail = await getCollaborationDetail(
    id,
    actor.authUser.id,
    actor.isModeratorOrAdmin
  );

  if (!detail) notFound();

  if (detail === 'FORBIDDEN') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <ErrorState
          title="Access restricted"
          message="Only collaboration participants and platform moderators may view private collaboration agreements."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <Link
        href="/collaborations"
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft size={15} />
        Back to collaborations
      </Link>

      <CollaborationWorkspace
        collaboration={
          detail.collaboration as unknown as React.ComponentProps<
            typeof CollaborationWorkspace
          >['collaboration']
        }
        versions={
          detail.versions as unknown as React.ComponentProps<
            typeof CollaborationWorkspace
          >['versions']
        }
        milestones={
          detail.milestones as unknown as React.ComponentProps<
            typeof CollaborationWorkspace
          >['milestones']
        }
        activities={
          detail.activities as unknown as React.ComponentProps<
            typeof CollaborationWorkspace
          >['activities']
        }
        linkedLaunchId={detail.linkedLaunch?.id ?? null}
        currentUserId={actor.authUser.id}
      />
    </div>
  );
}
