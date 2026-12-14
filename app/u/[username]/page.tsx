import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Rocket,
  ShieldCheck,
} from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { getPublicProfileByUsername } from '@/lib/services/directories.service';
import type { ProjectCardItem } from '@/lib/services/projects.service';
import { shortAddress } from '@/lib/utils';
import { ProjectCard } from '@/components/project-card';
import { Badge } from '@/components/ui/badge';
import {
  StartMessageButton,
  UserFollowButton,
} from '@/components/profiles/user-actions';
import { XAccountLink } from '@/components/profiles/x-account-link';

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username}` };
}

export const dynamic = 'force-dynamic';

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params;
  const { actor } = await getCurrentActor();
  const data = await getPublicProfileByUsername(
    username,
    actor?.authUser.id ?? null
  );

  if (!data) notFound();

  const {
    user,
    developerProfile,
    creatorProfile,
    reputation,
    projects,
    publicWallets,
    achievements,
    followersCount,
    isFollowing,
    launches,
  } = data;

  const isSelf = actor?.authUser.id === user.id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-10">
      <div className="rounded-3xl border border-line bg-panel p-6 sm:p-8 shadow-card">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name ?? user.username ?? 'Avatar'}
                className="h-16 w-16 rounded-2xl border border-line object-cover"
              />
            ) : (
              <div className="grid h-16 w-16 place-items-center rounded-2xl border border-mint/20 bg-mint/10 text-xl font-bold text-mint">
                {(user.display_name ?? user.username ?? 'P')[0]?.toUpperCase()}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground">
                  {user.display_name ?? user.username}
                </h1>
                {user.is_verified && (
                  <Badge tone="mint">
                    <CheckCircle2 size={12} />
                    Verified Profile
                  </Badge>
                )}
                <Badge tone="default">{user.primary_role}</Badge>
              </div>
              {user.username && (
                <p className="text-sm text-muted">@{user.username}</p>
              )}
              {user.bio && (
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                  {user.bio}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
                {user.github_url && (
                  <a
                    href={user.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-mint"
                  >
                    <Github size={14} />
                    {user.github_username ?? 'GitHub'}
                    {user.github_verified_at && (
                      <CheckCircle2 size={12} className="text-mint" />
                    )}
                  </a>
                )}
                <XAccountLink
                  xUrl={
                    user.x_url ??
                    ((creatorProfile?.community_links as Record<string, string> | null)
                      ?.x ??
                      null)
                  }
                  xUsername={user.x_username}
                />
                {user.website_url && (
                  <a
                    href={user.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-mint"
                  >
                    <Globe size={14} />
                    Website
                    <ExternalLink size={11} />
                  </a>
                )}
                {(creatorProfile?.community_links as Record<string, string> | null)
                  ?.telegram && (
                  <a
                    href={
                      (
                        creatorProfile?.community_links as Record<
                          string,
                          string
                        >
                      ).telegram
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-mint"
                  >
                    Telegram
                    <ExternalLink size={11} />
                  </a>
                )}
                {(creatorProfile?.community_links as Record<string, string> | null)
                  ?.discord && (
                  <a
                    href={
                      (
                        creatorProfile?.community_links as Record<
                          string,
                          string
                        >
                      ).discord
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-mint"
                  >
                    Discord
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div className="rounded-xl border border-line bg-ink px-4 py-2.5 text-right">
              <p className="font-mono text-lg font-bold text-mint">
                {reputation?.total_reputation ?? 0} REP
              </p>
              <p className="text-[11px] text-muted">
                Level {reputation?.level ?? 1} · {reputation?.total_xp ?? 0} XP ·{' '}
                {followersCount} {followersCount === 1 ? 'follower' : 'followers'}
              </p>
            </div>

            {!isSelf ? (
              <div className="flex flex-wrap gap-2">
                <UserFollowButton
                  targetUserId={user.id}
                  initialFollowing={isFollowing}
                  initialCount={followersCount}
                  isAuthenticated={Boolean(actor)}
                />
                <StartMessageButton
                  recipientUserId={user.id}
                  isAuthenticated={Boolean(actor)}
                />
              </div>
            ) : (
              <Link
                href="/dashboard"
                className="rounded-xl border border-line px-4 py-2 text-xs font-medium hover:border-mint/50"
              >
                Edit profile in Dashboard
              </Link>
            )}
          </div>
        </div>

        {(developerProfile || creatorProfile || publicWallets.length > 0) && (
          <div className="mt-7 grid gap-4 border-t border-line/70 pt-6 md:grid-cols-2">
            {developerProfile && (
              <div className="rounded-2xl border border-line bg-ink/50 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-mint">
                  Developer Track · {developerProfile.experience_level}
                </p>
                {developerProfile.headline && (
                  <p className="text-sm font-medium text-foreground">
                    {developerProfile.headline}
                  </p>
                )}
                {developerProfile.tech_stack.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {developerProfile.tech_stack.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-elevated px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {creatorProfile && (
              <div className="rounded-2xl border border-line bg-ink/50 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigoAccent">
                  Pump.fun Creator Track · {creatorProfile.availability_status}
                </p>
                {creatorProfile.headline && (
                  <p className="text-sm font-medium text-foreground">
                    {creatorProfile.headline}
                  </p>
                )}
                {creatorProfile.launch_experience_summary && (
                  <p className="text-xs leading-5 text-muted">
                    {creatorProfile.launch_experience_summary}
                  </p>
                )}
              </div>
            )}

            {publicWallets.length > 0 && (
              <div className="rounded-2xl border border-mint/20 bg-mint/5 p-4 md:col-span-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mint">
                  <ShieldCheck size={14} />
                  Signed-Message Verified Public Solana Wallets
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {publicWallets.map((w) => (
                    <span
                      key={w.id}
                      className="rounded-lg border border-mint/30 bg-ink px-3 py-1 font-mono text-xs text-foreground"
                    >
                      {w.label ? `${w.label}: ` : ''}
                      {shortAddress(w.address)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {achievements.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Award size={18} className="text-mint" />
            Earned Achievements
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((entry, idx) => {
              const ach = entry.achievement as {
                name: string;
                description: string;
                category: string;
              } | null;
              if (!ach) return null;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-line bg-panel p-4"
                >
                  <Badge tone="mint">{ach.category}</Badge>
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    {ach.name}
                  </p>
                  <p className="mt-1 text-xs text-muted">{ach.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {launches.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Rocket size={18} className="text-indigoAccent" />
            Approved Launches
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {launches.map((l) => (
              <Link
                key={l.id}
                href={`/launches/${l.id}` as Route}
                className="rounded-xl border border-line bg-panel p-4 hover:border-indigoAccent/50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {l.token_name}{' '}
                    <span className="text-muted">${l.token_symbol}</span>
                  </span>
                  <Badge tone="indigo">{l.verification_tier}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted">{l.launch_status}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-lg font-bold">
          Published Projects ({projects.length})
        </h2>
        {projects.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(projects as unknown as ProjectCardItem[]).map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No published projects yet.</p>
        )}
      </section>
    </div>
  );
}
