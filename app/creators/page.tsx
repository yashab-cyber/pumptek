import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { Search, ShieldCheck, Sparkles } from 'lucide-react';
import { searchCreators } from '@/lib/services/directories.service';
import { shortAddress } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';
import { XAccountLink } from '@/components/profiles/x-account-link';

export const metadata: Metadata = {
  title: 'Pump Creator Directory',
};

export const dynamic = 'force-dynamic';

export default async function CreatorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    availability?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const limit = 18;
  const sort =
    params.sort === 'launches' || params.sort === 'recent'
      ? params.sort
      : 'reputation';

  let items: Awaited<ReturnType<typeof searchCreators>>['items'] = [];
  let total = 0;
  let errorMessage: string | null = null;

  try {
    const res = await searchCreators({
      q: params.q?.trim() || undefined,
      availability: params.availability || undefined,
      sort,
      page,
      limit,
    });
    items = res.items;
    total = res.total;
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message : 'Unable to load creator directory.';
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigoAccent">
            Launch Partners
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Pump.fun creator directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Connect with community builders and launch strategists. Reputation
            reflects verified contributions and completed collaborations—never
            token trading volume.
          </p>
        </div>
        <Link
          href="/onboarding"
          className="self-start rounded-xl border border-line bg-panel px-4 py-2 text-xs font-medium hover:border-indigoAccent/60"
        >
          List your creator profile
        </Link>
      </div>

      <form
        method="GET"
        action="/creators"
        className="mt-8 grid gap-3 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="relative lg:col-span-2">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-3 text-muted"
          />
          <input
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search creators, experience, focus..."
            className="w-full rounded-xl border border-line bg-ink/80 py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-slate-500 focus:border-indigoAccent/60 focus:outline-none"
          />
        </div>
        <select
          name="availability"
          defaultValue={params.availability ?? ''}
          className="rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground"
        >
          <option value="">Any Availability</option>
          <option value="OPEN">Open</option>
          <option value="LIMITED">Limited</option>
          <option value="BUSY">Busy</option>
        </select>
        <div className="flex gap-2">
          <select
            name="sort"
            defaultValue={sort}
            className="min-w-0 flex-1 rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground"
          >
            <option value="reputation">Top Reputation</option>
            <option value="launches">Most Launches</option>
            <option value="recent">Recent</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-indigoAccent px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Search
          </button>
        </div>
      </form>

      {errorMessage ? (
        <div className="mt-8">
          <ErrorState message={errorMessage} />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Sparkles}
            title="No matching creators yet"
            description="Pump.fun creators can enable a creator profile during onboarding and optionally verify a public Solana wallet."
          />
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((creator) => {
              const user = creator.user!;
              const publicWallet = (user.wallets ?? []).find(
                (w) => w.is_public && w.verification_status === 'WALLET_SIGNED'
              );
              const href = (user.username
                ? `/u/${user.username}`
                : '/creators') as Route;
              return (
                <article
                  key={creator.user_id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 hover:border-indigoAccent/50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={href}
                          className="text-base font-semibold text-foreground hover:text-indigoAccent"
                        >
                          {user.display_name ?? user.username ?? 'Creator'}
                        </Link>
                        {user.username && (
                          <p className="text-xs text-muted">@{user.username}</p>
                        )}
                      </div>
                      <Badge tone="indigo">{creator.availability_status}</Badge>
                    </div>

                    <p className="mt-3 text-sm text-slate-300">
                      {creator.headline ??
                        user.bio ??
                        'Pump.fun launch & community creator'}
                    </p>

                    {creator.launch_experience_summary && (
                      <p className="mt-2 line-clamp-2 text-xs text-muted">
                        {creator.launch_experience_summary}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        {publicWallet ? (
                          <span className="inline-flex items-center gap-1 text-mint">
                            <ShieldCheck size={13} />
                            {shortAddress(publicWallet.address)}
                          </span>
                        ) : (
                          'Wallet unverified'
                        )}
                      </span>
                      <XAccountLink
                        xUrl={user.x_url ?? creator.community_links?.x}
                        xUsername={user.x_username}
                        compact
                      />
                    </div>
                    <span className="font-mono text-indigo-300">
                      {user.reputation?.total_reputation ?? 0} REP
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={limit}
            total={total}
            basePath="/creators"
            query={{
              q: params.q,
              availability: params.availability,
              sort,
            }}
          />
        </>
      )}
    </div>
  );
}
