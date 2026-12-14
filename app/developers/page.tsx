import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { CheckCircle2, Code2, Search } from 'lucide-react';
import { searchDevelopers } from '@/lib/services/directories.service';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';
import { XAccountLink } from '@/components/profiles/x-account-link';

export const metadata: Metadata = {
  title: 'Developer Directory',
};

export const dynamic = 'force-dynamic';

export default async function DevelopersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    tech?: string;
    skill?: string;
    experience?: string;
    availability?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const limit = 18;
  const sort = params.sort === 'recent' ? 'recent' : 'reputation';

  let items: Awaited<ReturnType<typeof searchDevelopers>>['items'] = [];
  let total = 0;
  let errorMessage: string | null = null;

  try {
    const res = await searchDevelopers({
      q: params.q?.trim() || undefined,
      tech: params.tech?.trim() || undefined,
      skill: params.skill?.trim() || undefined,
      experience: params.experience || undefined,
      availability: params.availability || undefined,
      sort,
      page,
      limit,
    });
    items = res.items;
    total = res.total;
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message : 'Unable to load developer directory.';
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
            Builder Network
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Technology developer directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Find engineers, AI builders, mobile developers, and systems
            architects ready for transparent collaboration.
          </p>
        </div>
        <Link
          href="/onboarding"
          className="self-start rounded-xl border border-line bg-panel px-4 py-2 text-xs font-medium hover:border-mint/50"
        >
          List your developer profile
        </Link>
      </div>

      <form
        method="GET"
        action="/developers"
        className="mt-8 grid gap-3 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-3 text-muted"
          />
          <input
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search developers, headlines, bios..."
            className="w-full rounded-xl border border-line bg-ink/80 py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none"
          />
        </div>
        <input
          name="tech"
          defaultValue={params.tech ?? ''}
          placeholder="Exact stack (e.g. Rust)"
          className="rounded-xl border border-line bg-ink/80 px-3 py-2.5 text-sm text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none"
        />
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
            <option value="recent">Recently Updated</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-mint px-4 py-2.5 text-xs font-semibold text-ink hover:bg-emerald-300"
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
            icon={Code2}
            title="No matching developers yet"
            description="Adjust your filters or complete onboarding with a Developer profile to appear here."
          />
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((dev) => {
              const user = dev.user!;
              const href = (user.username
                ? `/u/${user.username}`
                : '/developers') as Route;
              return (
                <article
                  key={dev.user_id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 hover:border-mint/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={href}
                          className="inline-flex items-center gap-1.5 text-base font-semibold text-foreground hover:text-mint"
                        >
                          <span>
                            {user.display_name ?? user.username ?? 'Developer'}
                          </span>
                          {user.github_verified_at && (
                            <CheckCircle2 size={14} className="text-mint" />
                          )}
                        </Link>
                        {user.username && (
                          <p className="text-xs text-muted">@{user.username}</p>
                        )}
                      </div>
                      <Badge tone="mint">{dev.availability_status}</Badge>
                    </div>

                    <p className="mt-3 text-sm text-slate-300">
                      {dev.headline ?? user.bio ?? 'Software builder on PumpTek'}
                    </p>

                    {dev.tech_stack.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {dev.tech_stack.slice(0, 6).map((t) => (
                          <span
                            key={t}
                            className="rounded-md border border-line/70 bg-elevated px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <span>{dev.experience_level}</span>
                      <XAccountLink
                        xUrl={user.x_url}
                        xUsername={user.x_username}
                        compact
                      />
                    </div>
                    <span className="font-mono text-mint">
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
            basePath="/developers"
            query={{
              q: params.q,
              tech: params.tech,
              availability: params.availability,
              sort,
            }}
          />
        </>
      )}
    </div>
  );
}
