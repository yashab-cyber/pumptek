import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { ExternalLink, Plus, Rocket, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { shortAddress } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Assisted Launch Directory',
};

export const dynamic = 'force-dynamic';

export default async function LaunchesPage() {
  const supabase = await createClient();
  const { data: launches, error } = await supabase
    .from('token_launches')
    .select(
      `
      *,
      project:projects!token_launches_project_id_fkey(id, slug, name, tagline),
      creator:users!token_launches_creator_user_id_fkey(id, username, display_name)
    `
    )
    .is('deleted_at', null)
    .eq('is_public', true)
    .eq('agreement_confirmed', true)
    .in('launch_status', ['APPROVED_BY_COLLABORATORS', 'LAUNCHED', 'GRADUATED'])
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
            Non-Custodial Assisted Launches
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Creator-approved launch directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every listed launch is backed by a technology project and explicit
            agreement confirmation. PumpTek never creates tokens autonomously,
            custodies funds, or promises financial outcomes.
          </p>
        </div>

        <Link
          href="/launches/new"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-mint px-4 py-2.5 text-sm font-semibold text-ink hover:bg-emerald-300"
        >
          <Plus size={16} />
          Register Launch
        </Link>
      </div>

      {error ? (
        <div className="mt-8">
          <ErrorState message={error.message} />
        </div>
      ) : (launches ?? []).length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Rocket}
            title="No mutually approved launches listed yet"
            description="Once a developer and Pump.fun creator approve their collaboration and publish an external launch link, it appears here with clear verification provenance."
            action={
              <Link
                href="/launches/new"
                className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink"
              >
                Prepare a launch record
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(launches ?? []).map((launch) => {
            const project = launch.project as {
              slug: string;
              name: string;
              tagline: string;
            } | null;
            const creator = launch.creator as {
              username: string | null;
              display_name: string | null;
            } | null;

            return (
              <article
                key={launch.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 hover:border-mint/40"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="mint">{launch.launch_status}</Badge>
                    <Badge
                      tone={
                        launch.verification_tier === 'USER_SUBMITTED'
                          ? 'amber'
                          : 'indigo'
                      }
                    >
                      <ShieldCheck size={11} />
                      {launch.verification_tier}
                    </Badge>
                  </div>

                  <Link
                    href={`/launches/${launch.id}` as Route}
                    className="mt-3 block text-xl font-bold text-foreground hover:text-mint"
                  >
                    {launch.token_name}{' '}
                    <span className="text-muted">${launch.token_symbol}</span>
                  </Link>

                  {project && (
                    <p className="mt-1.5 text-xs text-muted">
                      Project:{' '}
                      <Link
                        href={`/projects/${project.slug}` as Route}
                        className="text-slate-300 hover:text-mint"
                      >
                        {project.name}
                      </Link>
                    </p>
                  )}

                  {launch.mint_address && (
                    <p className="mt-2 font-mono text-[11px] text-muted">
                      Mint: {shortAddress(launch.mint_address)}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-line/70 pt-3.5 text-xs">
                  <span className="text-muted">
                    by{' '}
                    {creator?.display_name ?? creator?.username ?? 'Creator'}
                  </span>
                  <div className="flex items-center gap-3">
                    {launch.pump_fun_url && (
                      <a
                        href={launch.pump_fun_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-mint hover:underline"
                      >
                        Pump.fun
                        <ExternalLink size={12} />
                      </a>
                    )}
                    <Link
                      href={`/launches/${launch.id}` as Route}
                      className="font-medium text-indigoAccent hover:underline"
                    >
                      Details →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
