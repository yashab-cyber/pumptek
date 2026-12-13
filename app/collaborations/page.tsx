import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { ArrowUpRight, Handshake, Plus } from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { listUserCollaborations } from '@/lib/services/collaborations.service';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Collaborations',
};

export const dynamic = 'force-dynamic';

export default async function CollaborationsDashboardPage() {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/collaborations');
  }

  let items: Awaited<ReturnType<typeof listUserCollaborations>> = [];
  let errorMsg: string | null = null;
  try {
    items = await listUserCollaborations(actor.authUser.id);
  } catch (err) {
    errorMsg =
      err instanceof Error ? err.message : 'Unable to load collaborations.';
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
            Collaboration Workspace
          </p>
          <h1 className="mt-2 text-3xl font-bold text-foreground">
            Your partnerships & proposals
          </h1>
        </div>
        <Link
          href="/collaborations/new"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-mint px-4 py-2.5 text-sm font-semibold text-ink hover:bg-emerald-300"
        >
          <Plus size={16} />
          New Proposal
        </Link>
      </div>

      {errorMsg ? (
        <div className="mt-8">
          <ErrorState message={errorMsg} />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Handshake}
            title="No collaborations yet"
            description="Browse projects in the marketplace or send a collaboration proposal to a developer or Pump.fun creator."
            action={
              <Link
                href="/collaborations/new"
                className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink hover:bg-emerald-300"
              >
                Create first proposal
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-4">
          {items.map((item) => {
            const project = item.project as {
              name: string;
              slug: string;
            } | null;
            const participants = (item.participants ?? []) as Array<{
              user_id: string;
              role: string;
              user: { display_name: string | null; username: string | null } | null;
            }>;
            return (
              <Link
                key={item.id}
                href={`/collaborations/${item.id}` as Route}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-panel p-5 transition hover:border-mint/40 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="mint">{item.status}</Badge>
                    <Badge tone="default">
                      {item.is_public ? 'Public' : 'Private'}
                    </Badge>
                    <span className="text-xs text-muted">
                      Updated {formatRelativeDate(item.updated_at)}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-foreground">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Project: {project?.name ?? 'Project'} · Participants:{' '}
                    {participants
                      .map(
                        (p) =>
                          `${p.user?.display_name ?? p.user?.username ?? 'Member'} (${p.role})`
                      )
                      .join(' · ')}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-mint shrink-0">
                  Open workspace
                  <ArrowUpRight size={14} />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
