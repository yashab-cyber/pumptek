import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  ProjectComments,
  type CommentItem,
} from '@/components/projects/project-comments';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: 'Launch Details',
};

export const dynamic = 'force-dynamic';

export default async function LaunchDetailPage({ params }: Props) {
  const { id } = await params;
  const { actor } = await getCurrentActor();
  const supabase = await createClient();

  const { data: launch } = await supabase
    .from('token_launches')
    .select(
      `
      *,
      project:projects!token_launches_project_id_fkey(id, slug, name, tagline, owner_id),
      creator:users!token_launches_creator_user_id_fkey(id, username, display_name, is_verified)
    `
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!launch) notFound();

  const { data: comments } = await supabase
    .from('comments')
    .select(
      `
      id, body, parent_id, created_at, author_id,
      author:users!comments_author_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
    `
    )
    .eq('launch_id', id)
    .is('deleted_at', null)
    .eq('moderation_status', 'APPROVED')
    .order('created_at', { ascending: true });

  const project = launch.project as {
    id: string;
    slug: string;
    name: string;
    tagline: string;
  } | null;
  const creator = launch.creator as {
    username: string | null;
    display_name: string | null;
  } | null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <Link
        href="/launches"
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft size={15} />
        Back to launch directory
      </Link>

      <div className="rounded-3xl border border-line bg-panel p-6 sm:p-9 space-y-6 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="mint">{launch.launch_status}</Badge>
          <Badge
            tone={
              launch.verification_tier === 'USER_SUBMITTED' ? 'amber' : 'indigo'
            }
          >
            <ShieldCheck size={12} />
            Provenance: {launch.verification_tier}
          </Badge>
          <Badge tone={launch.agreement_confirmed ? 'emerald' : 'amber'}>
            {launch.agreement_confirmed
              ? 'Collaborators Confirmed'
              : 'Pending Confirmation'}
          </Badge>
        </div>

        <div>
          <h1 className="text-3xl font-bold text-foreground">
            {launch.token_name}{' '}
            <span className="text-muted">${launch.token_symbol}</span>
          </h1>
          <p className="mt-1 text-xs text-muted">
            Network: {launch.network} · Registered{' '}
            {formatRelativeDate(launch.created_at)}
          </p>
        </div>

        <div className="grid gap-4 rounded-2xl border border-line bg-ink/50 p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-muted">Technology Project</p>
            {project ? (
              <Link
                href={`/projects/${project.slug}` as Route}
                className="mt-1 inline-block text-sm font-semibold text-mint hover:underline"
              >
                {project.name} →
              </Link>
            ) : (
              <p className="mt-1 text-foreground">Unlinked</p>
            )}
          </div>
          <div>
            <p className="text-muted">Creator Attribution</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {creator?.display_name ?? creator?.username ?? 'Creator'}
            </p>
          </div>
          <div>
            <p className="text-muted">Mint Address</p>
            <p className="mt-1 break-all font-mono text-slate-200">
              {launch.mint_address ?? 'Not yet assigned'}
            </p>
          </div>
          <div>
            <p className="text-muted">Creator Wallet</p>
            <p className="mt-1 break-all font-mono text-slate-200">
              {launch.creator_wallet ?? 'Not provided'}
            </p>
          </div>
        </div>

        {launch.pump_fun_url && (
          <a
            href={launch.pump_fun_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-2.5 text-sm font-semibold text-ink hover:bg-emerald-300"
          >
            View External Pump.fun Page
            <ExternalLink size={15} />
          </a>
        )}

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-ink/50 p-3.5 text-xs text-muted">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-300" />
          <p>
            Verification tiers distinguish user-submitted claims (
            <code>USER_SUBMITTED</code>) from Ed25519 signed-message wallet
            proofs (<code>WALLET_SIGNED</code>) and read-only Solana RPC checks
            (<code>ONCHAIN_VERIFIED</code>). PumpTek makes no guarantees of
            token performance or financial returns.
          </p>
        </div>

        <div className="border-t border-line/70 pt-6">
          <ProjectComments
            targetType="launch"
            targetId={launch.id}
            initialComments={(comments ?? []) as unknown as CommentItem[]}
            isAuthenticated={Boolean(actor)}
          />
        </div>
      </div>
    </div>
  );
}
