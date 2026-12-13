import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { Info, ShieldCheck, Trophy } from 'lucide-react';
import {
  getLeaderboard,
  REPUTATION_RULES,
  type LeaderboardCategory,
  type LeaderboardPeriod,
} from '@/lib/services/reputation.service';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Global Leaderboard',
};

export const dynamic = 'force-dynamic';

const CATEGORIES: Array<{ id: LeaderboardCategory; label: string }> = [
  { id: 'top_developers', label: 'Top Developers' },
  { id: 'top_creators', label: 'Top Pump Creators' },
  { id: 'top_projects', label: 'Top Projects' },
  { id: 'top_collaborators', label: 'Top Collaborators' },
  { id: 'rising_stars', label: 'Rising Stars' },
  { id: 'community_contributors', label: 'Community Contributors' },
  { id: 'monthly_champions', label: 'Monthly Champions' },
];

const PERIODS: Array<{ id: LeaderboardPeriod; label: string }> = [
  { id: 'all_time', label: 'All-Time' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'weekly', label: 'Weekly' },
];

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; period?: string }>;
}) {
  const params = await searchParams;
  const category = CATEGORIES.some((c) => c.id === params.category)
    ? (params.category as LeaderboardCategory)
    : 'top_developers';
  const period = PERIODS.some((p) => p.id === params.period)
    ? (params.period as LeaderboardPeriod)
    : 'all_time';

  let entries: Awaited<ReturnType<typeof getLeaderboard>> = [];
  let errorMsg: string | null = null;
  try {
    entries = await getLeaderboard({ category, period });
  } catch (err) {
    errorMsg =
      err instanceof Error ? err.message : 'Unable to compute rankings.';
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-mint/25 bg-mint/10 text-mint">
            <Trophy size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
              Audited Reputation Ledger ({REPUTATION_RULES.version})
            </p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
              Global community leaderboard
            </h1>
          </div>
        </div>

        <div className="flex gap-1.5 rounded-xl border border-line bg-panel p-1 self-start">
          {PERIODS.map((p) => (
            <Link
              key={p.id}
              href={`/leaderboard?category=${category}&period=${p.id}` as Route}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                period === p.id
                  ? 'bg-mint font-semibold text-ink'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.id}
            href={`/leaderboard?category=${cat.id}&period=${period}` as Route}
            className={`rounded-xl px-3.5 py-2 text-xs font-medium transition ${
              category === cat.id
                ? 'border border-mint/50 bg-mint/15 text-mint font-semibold'
                : 'border border-line bg-panel text-muted hover:text-foreground'
            }`}
          >
            {cat.label}
          </Link>
        ))}
      </div>

      {errorMsg ? (
        <ErrorState message={errorMsg} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No rankings yet in this category"
          description="Rankings update automatically from verified project publications, completed collaborations, milestones, and constructive community participation."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card">
          <div className="grid grid-cols-[64px_1fr_auto] border-b border-line px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span>Rank</span>
            <span>Member / Project</span>
            <span className="text-right">Score</span>
          </div>
          {entries.map((entry, idx) => (
            <Link
              key={entry.id}
              href={entry.href as Route}
              className="grid grid-cols-[64px_1fr_auto] items-center border-b border-line/60 px-5 py-4 transition last:border-0 hover:bg-white/[0.02]"
            >
              <span
                className={`font-mono text-sm font-bold ${
                  idx < 3 ? 'text-mint' : 'text-muted'
                }`}
              >
                #{idx + 1}
              </span>
              <div className="min-w-0 pr-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold text-foreground">
                    {entry.title}
                  </span>
                  <Badge tone="default">{entry.badge}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {entry.subtitle} · {entry.secondaryMetric}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-mint">
                {entry.score} {category === 'top_projects' ? 'PTS' : 'REP'}
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Ranking Explanation & Anti-Abuse Policy */}
      <section className="rounded-2xl border border-line bg-panel p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Info size={18} className="text-mint" />
          <h2 className="text-base font-semibold text-foreground">
            How PumpTek Reputation Is Calculated
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REPUTATION_RULES.events.map((rule) => (
            <div
              key={rule.eventType}
              className="rounded-xl border border-line bg-ink/50 p-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-mint">
                  +{rule.points} REP
                </span>
                <span className="text-[11px] text-muted">{rule.cap}</span>
              </div>
              <p className="mt-2 font-medium text-foreground">
                {rule.description}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2.5 border-t border-line pt-4 text-xs text-muted">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-mint" />
          <p>{REPUTATION_RULES.excluded.join(' ')}</p>
        </div>
      </section>
    </div>
  );
}
