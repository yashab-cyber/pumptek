import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  Handshake,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { getHomeOverview } from '@/lib/services/home.service';
import { formatRelativeDate } from '@/lib/utils';
import { ProjectCard } from '@/components/project-card';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const overview = await getHomeOverview();
  const showcaseProjects = overview.featuredProjects.length
    ? overview.featuredProjects
    : overview.trendingProjects;

  return (
    <div>
      {overview.announcements.length > 0 && (
        <div
          className={`border-b px-4 py-2.5 text-center text-xs text-slate-200 ${
            overview.announcements[0].severity === 'WARNING'
              ? 'border-amber-500/30 bg-amber-500/10'
              : overview.announcements[0].severity === 'RELEASE'
                ? 'border-indigoAccent/30 bg-indigoAccent/10'
                : 'border-mint/20 bg-mint/5'
          }`}
        >
          <span
            className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
              overview.announcements[0].severity === 'WARNING'
                ? 'bg-amber-500/20 text-amber-300'
                : overview.announcements[0].severity === 'RELEASE'
                  ? 'bg-indigoAccent/20 text-indigo-300'
                  : 'bg-mint/20 text-mint'
            }`}
          >
            {overview.announcements[0].severity}
          </span>
          <span className="mr-2 font-semibold text-foreground">
            {overview.announcements[0].title}:
          </span>
          <span className="text-slate-300">{overview.announcements[0].body}</span>
        </div>
      )}

      {overview.infraError && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
          <ErrorState
            title="Supabase data service notice"
            message={overview.infraError}
          />
        </div>
      )}

      {/* Hero Section */}
      <section className="relative isolate overflow-hidden border-b border-line/60">
        <div className="grid-bg absolute inset-0 -z-20 opacity-60" />
        <div className="absolute -right-40 -top-40 -z-10 h-[460px] w-[460px] rounded-full bg-mint/10 blur-[130px]" />
        <div className="absolute -left-40 bottom-0 -z-10 h-[360px] w-[360px] rounded-full bg-indigoAccent/10 blur-[130px]" />

        <div className="mx-auto grid max-w-7xl grid-cols-1 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-[1.06fr_0.94fr] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:py-16 xl:gap-x-12">
          {/* 1. Tagline & Main Headline */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:self-start">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-mint/25 bg-mint/10 px-3 py-1 text-xs font-medium text-mint">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              WHERE TECHNOLOGY MEETS CRYPTO
            </div>

            <h1 className="max-w-3xl text-4xl font-black leading-[1.06] tracking-tight sm:text-5xl xl:text-6xl">
              Build technology.
              <br />
              <span className="bg-gradient-to-r from-mint to-indigoAccent bg-clip-text text-transparent">
                Launch culture.
              </span>
            </h1>
          </div>

          {/* 2. PumpTek Mascot (mobile: after headline / before description; desktop: large right column) */}
          <div className="my-5 flex w-full justify-center sm:my-7 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:my-0 lg:items-center lg:self-center">
            <div className="relative flex w-[74%] max-w-[300px] items-center justify-center sm:w-[70%] sm:max-w-[490px] lg:w-[96%] lg:max-w-[520px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 -z-10 rounded-full bg-mint/15 blur-3xl"
              />
              <Image
                src="/images/file_0000000027bc82088ee75c3deb68ff5b.png"
                alt="PumpTek mascot coding on a laptop"
                width={1331}
                height={1181}
                sizes="(max-width: 640px) 74vw, (max-width: 1024px) 490px, 520px"
                priority
                className="h-auto w-full select-none drop-shadow-[0_16px_36px_rgba(66,230,192,0.22)]"
              />
            </div>
          </div>

          {/* 3. Description, CTAs & Real Database-Backed Ecosystem Metrics */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:self-start">
            <p className="max-w-xl text-base leading-7 text-muted lg:mt-5">
              PumpTek connects technology developers building real software, AI
              tools, and open-source infrastructure with Pump.fun creators who
              bring community growth and launch execution—governed by transparent
              agreements and earned reputation.
            </p>

            <div className="mt-6 flex flex-wrap gap-3 sm:mt-7">
              <Link
                href="/projects"
                className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 text-sm font-semibold text-ink transition hover:bg-emerald-300"
              >
                Explore projects
                <ArrowUpRight size={16} />
              </Link>
              <Link
                href="/projects/new"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-5 py-3 text-sm font-semibold text-foreground transition hover:border-mint/50"
              >
                Publish a project
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/creators"
                className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-3 text-sm font-medium text-muted transition hover:border-indigoAccent/50 hover:text-foreground"
              >
                Meet Pump creators
              </Link>
            </div>

            {/* Real Database-Backed Ecosystem Metrics */}
            <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: 'Projects', value: overview.stats.projectsCount },
                { label: 'Developers', value: overview.stats.developersCount },
                { label: 'Creators', value: overview.stats.creatorsCount },
                {
                  label: 'Public Collabs',
                  value: overview.stats.collaborationsCount,
                },
                { label: 'Launches', value: overview.stats.launchesCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-line bg-panel/80 px-3 py-3"
                >
                  <p className="font-mono text-xl font-bold text-foreground">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Collaboration Protocol Band */}
      <section className="border-b border-line/60 bg-panel/30">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint">
                Collaboration Protocol
              </p>
              <h2 className="mt-1 text-lg font-semibold text-foreground sm:text-xl">
                Structured from proposal to launch
              </h2>
            </div>
            <Badge tone="indigo">Non-Custodial</Badge>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Developers ship real technology',
                desc: 'Repositories, live demos, tech stacks & roadmaps',
                icon: Code2,
              },
              {
                step: '02',
                title: 'Creators propose launch partnerships',
                desc: 'Verified wallets, community channels & launch plans',
                icon: Users,
              },
              {
                step: '03',
                title: 'Both approve immutable agreement snapshots',
                desc: 'Versioned terms, milestones & mutual public consent',
                icon: ShieldCheck,
              },
              {
                step: '04',
                title: 'Assisted Pump.fun launch directory',
                desc: 'Honest verification tiers with community discussion',
                icon: Rocket,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3.5 rounded-xl border border-line/70 bg-panel/90 p-4 shadow-card"
              >
                <span className="mt-0.5 font-mono text-xs font-bold text-mint">
                  {item.step}
                </span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-elevated text-mint">
                  <item.icon size={17} />
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured / Trending Projects */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
              Marketplace Discovery
            </p>
            <h2 className="mt-1.5 text-2xl font-bold sm:text-3xl">
              Featured & trending projects
            </h2>
          </div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-mint hover:text-emerald-300"
          >
            Browse marketplace
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {showcaseProjects.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {showcaseProjects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Code2}
            title="No published projects yet"
            description="Publish the first real software, AI tool, or open-source build to kick off collaborations."
            action={
              <Link
                href="/projects/new"
                className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink hover:bg-emerald-300"
              >
                Publish first project
              </Link>
            }
          />
        )}
      </section>

      {/* Recently Published Projects */}
      {overview.recentProjects.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-xl font-bold text-foreground">
              Recently published
            </h2>
            <Link
              href="/projects?sort=recent"
              className="text-xs font-medium text-muted hover:text-mint"
            >
              View latest →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {overview.recentProjects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </section>
      )}

      {/* Builders & Creators Directories Preview */}
      <section className="border-y border-line/70 bg-panel/30 py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 size={18} className="text-mint" />
                <h2 className="text-xl font-bold">Featured developers</h2>
              </div>
              <Link
                href="/developers"
                className="text-xs font-medium text-mint hover:underline"
              >
                Directory →
              </Link>
            </div>
            {overview.featuredDevelopers.length > 0 ? (
              <div className="grid gap-3">
                {overview.featuredDevelopers.map((dev) => (
                  <Link
                    key={dev.user_id}
                    href={
                      (dev.user?.username
                        ? `/u/${dev.user.username}`
                        : '/developers') as Route
                    }
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4 hover:border-mint/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {dev.user?.display_name ??
                          dev.user?.username ??
                          'Developer'}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {dev.headline ?? 'Software & Web3 builder'}
                      </p>
                      {dev.tech_stack.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {dev.tech_stack.slice(0, 4).map((t) => (
                            <span
                              key={t}
                              className="rounded bg-elevated px-1.5 py-0.5 text-[10px] text-slate-300"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <Badge tone="mint">{dev.availability_status}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="Developer directory is open"
                description="Developers who enable their public builder profile appear here."
              />
            )}
          </div>

          <div>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-indigoAccent" />
                <h2 className="text-xl font-bold">Featured Pump.fun creators</h2>
              </div>
              <Link
                href="/creators"
                className="text-xs font-medium text-indigoAccent hover:underline"
              >
                Directory →
              </Link>
            </div>
            {overview.featuredCreators.length > 0 ? (
              <div className="grid gap-3">
                {overview.featuredCreators.map((creator) => (
                  <Link
                    key={creator.user_id}
                    href={
                      (creator.user?.username
                        ? `/u/${creator.user.username}`
                        : '/creators') as Route
                    }
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4 hover:border-indigoAccent/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {creator.user?.display_name ??
                          creator.user?.username ??
                          'Creator'}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {creator.headline ?? 'Pump.fun launch & community partner'}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted">
                        {creator.public_launches_count} linked public launches
                      </p>
                    </div>
                    <Badge tone="indigo">{creator.availability_status}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Handshake}
                title="Creator directory is open"
                description="Pump.fun creators seeking real technology partners appear here once onboarded."
              />
            )}
          </div>
        </div>
      </section>

      {/* Community Activity & Leaderboard Preview */}
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
        <div>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare size={18} className="text-mint" />
              <h2 className="text-xl font-bold">Latest community activity</h2>
            </div>
            <Link
              href="/community"
              className="text-xs font-medium text-mint hover:underline"
            >
              All discussions →
            </Link>
          </div>

          {overview.recentDiscussions.length > 0 ? (
            <div className="space-y-3">
              {overview.recentDiscussions.map((disc) => (
                <Link
                  key={disc.id}
                  href={`/community/${disc.id}` as Route}
                  className="block rounded-xl border border-line bg-panel p-4 hover:border-mint/40"
                >
                  <div className="flex items-center justify-between text-xs text-muted">
                    <Badge tone="default">{disc.category}</Badge>
                    <span>{formatRelativeDate(disc.created_at)}</span>
                  </div>
                  <p className="mt-2 font-semibold text-foreground">
                    {disc.title}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    by{' '}
                    {disc.author?.display_name ??
                      disc.author?.username ??
                      'Member'}{' '}
                    · {disc.comments_count} replies
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="Start the community conversation"
              description="Share technical feedback, collaboration insights, or questions with builders and creators."
            />
          )}
        </div>

        <div>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-mint" />
              <h2 className="text-xl font-bold">Reputation leaderboard</h2>
            </div>
            <Link
              href="/leaderboard"
              className="text-xs font-medium text-mint hover:underline"
            >
              Full rankings →
            </Link>
          </div>

          {overview.leaderboardPreview.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-panel">
              {overview.leaderboardPreview.map((row, idx) => (
                <div
                  key={row.user_id}
                  className="flex items-center justify-between border-b border-line/60 px-4 py-3.5 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs font-bold text-mint">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {row.user?.display_name ??
                          row.user?.username ??
                          'Member'}
                      </p>
                      <p className="text-[11px] text-muted">
                        {row.user?.primary_role ?? 'MEMBER'} · Level {row.level}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-mint">
                    {row.total_reputation} REP
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Trophy}
              title="Earned reputation rankings"
              description="Rankings populate automatically as builders publish projects, finish milestones, and ship collaborations."
            />
          )}
        </div>
      </section>
    </div>
  );
}
