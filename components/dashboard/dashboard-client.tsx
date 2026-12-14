'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  Award,
  Bookmark,
  Code2,
  FolderGit2,
  Gift,
  Handshake,
  Plus,
  Settings,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { FullOwnProfile } from '@/lib/services/profiles.service';
import type { ReferralOverview } from '@/lib/services/referrals.service';
import type { Tables } from '@/types/database';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { ReferralPanel } from '@/components/dashboard/referral-panel';
import { ProfileEditor } from '@/components/profiles/profile-editor';
import { XAccountLink } from '@/components/profiles/x-account-link';
import { WalletVerificationPanel } from '@/components/wallet/wallet-verification-panel';

export type DashboardTab =
  | 'overview'
  | 'projects'
  | 'collaborations'
  | 'referrals'
  | 'saved'
  | 'wallets'
  | 'settings';

export function DashboardClient({
  fullProfile,
  email,
  initialTab = 'overview',
  followersCount,
  referralOverview,
  myProjects,
  myCollaborations,
  savedProjects,
  achievements,
  notifications,
}: {
  fullProfile: FullOwnProfile;
  email: string | null;
  initialTab?: DashboardTab;
  followersCount: number;
  referralOverview: ReferralOverview;
  myProjects: Array<{
    id: string;
    slug: string;
    name: string;
    visibility: string;
    dev_status: string;
    votes_count: number;
    collaborations_count: number;
    updated_at: string;
  }>;
  myCollaborations: Array<{
    id: string;
    title: string;
    status: string;
    initiator_id: string;
    updated_at: string;
    project: { name: string; slug: string } | null;
  }>;
  savedProjects: Array<{
    project: {
      id: string;
      slug: string;
      name: string;
      tagline: string;
      dev_status: string;
    } | null;
  }>;
  achievements: Array<{
    awarded_at: string;
    achievement: { name: string; description: string; category: string } | null;
  }>;
  notifications: Tables<'notifications'>[];
}) {
  const [tab, setTab] = React.useState<DashboardTab>(initialTab);
  const user = fullProfile.user;
  const rep = fullProfile.reputation;

  const sentCollabs = myCollaborations.filter(
    (c) => c.initiator_id === user?.id
  );
  const receivedCollabs = myCollaborations.filter(
    (c) => c.initiator_id !== user?.id
  );

  return (
    <div className="space-y-8">
      {/* Top Profile & Role Banner */}
      <div className="rounded-3xl border border-line bg-panel p-6 sm:p-8 shadow-card">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">{user?.primary_role ?? 'COMMUNITY'}</Badge>
              {user?.is_developer && <Badge tone="default">Developer</Badge>}
              {user?.is_creator && <Badge tone="indigo">Pump Creator</Badge>}
              {user?.github_verified_at && (
                <Badge tone="emerald">GitHub Linked</Badge>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">
              {user?.display_name ?? user?.username ?? 'PumpTek Workspace'}
            </h1>
            <p className="mt-1 text-xs text-muted">
              {user?.username ? `@${user.username} · ` : ''}
              {email ?? 'Authenticated session'}
            </p>
            {user?.x_url && (
              <div className="mt-2">
                <XAccountLink
                  xUrl={user.x_url}
                  xUsername={user.x_username}
                  compact
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-line bg-ink px-4 py-3 text-right">
              <p className="font-mono text-xl font-bold text-mint">
                {rep?.total_reputation ?? 0} REP
              </p>
              <p className="text-[11px] text-muted">
                Level {rep?.level ?? 1} · {rep?.total_xp ?? 0} XP · {followersCount}{' '}
                {followersCount === 1 ? 'follower' : 'followers'}
              </p>
            </div>
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-4 py-3 text-xs font-semibold text-ink hover:bg-emerald-300"
            >
              <Plus size={15} />
              Publish Project
            </Link>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
          {[
            { id: 'overview' as const, label: 'Overview', icon: Trophy },
            {
              id: 'projects' as const,
              label: `My Projects (${myProjects.length})`,
              icon: FolderGit2,
            },
            {
              id: 'collaborations' as const,
              label: `Proposals & Collabs (${myCollaborations.length})`,
              icon: Handshake,
            },
            {
              id: 'referrals' as const,
              label: `Referrals (${referralOverview.stats.totalCompleted})`,
              icon: Gift,
            },
            {
              id: 'saved' as const,
              label: `Saved (${savedProjects.length})`,
              icon: Bookmark,
            },
            {
              id: 'wallets' as const,
              label: `Wallets (${fullProfile.wallets.length})`,
              icon: Wallet,
            },
            { id: 'settings' as const, label: 'Profile Settings', icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-mint text-ink'
                  : 'border border-line bg-ink/50 text-muted hover:text-foreground'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <ReferralPanel
            overview={referralOverview}
            followersCount={followersCount}
            compact
            onOpenTab={() => setTab('referrals')}
          />

          <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Award size={17} className="text-mint" />
              Achievements ({achievements.length})
            </h2>
            {achievements.length === 0 ? (
              <p className="text-sm text-muted">
                Publish a project, finish a collaboration, or contribute to
                community threads to unlock badges.
              </p>
            ) : (
              <div className="grid gap-3">
                {achievements.map((a, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-line bg-ink/50 p-3.5"
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {a.achievement?.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {a.achievement?.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Recent Notifications</h2>
              <Link
                href="/notifications"
                className="text-xs text-mint hover:underline"
              >
                View all →
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-muted">No recent notifications.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 5).map((n) => {
                  const content = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-muted">
                          {formatRelativeDate(n.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-muted">{n.body}</p>
                    </>
                  );
                  const baseClass = `block rounded-xl border p-3 text-xs transition-colors ${
                    n.read_at
                      ? 'border-line bg-ink/50'
                      : 'border-mint/30 bg-elevated/60'
                  }`;

                  return n.href ? (
                    <Link
                      key={n.id}
                      href={n.href as Route}
                      className={`${baseClass} hover:border-mint/50`}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div key={n.id} className={baseClass}>
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {tab === 'referrals' && (
        <ReferralPanel
          overview={referralOverview}
          followersCount={followersCount}
        />
      )}

      {tab === 'projects' && (
        <div>
          {myProjects.length === 0 ? (
            <EmptyState
              icon={Code2}
              title="You haven't published any projects yet"
              description="Share a software build, tool, or open-source repo to find collaborators."
              action={
                <Link
                  href="/projects/new"
                  className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink"
                >
                  Publish Project
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3">
              {myProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="mint">{proj.visibility}</Badge>
                      <Badge tone="default">{proj.dev_status}</Badge>
                    </div>
                    <Link
                      href={`/projects/${proj.slug}` as Route}
                      className="mt-2 block text-base font-semibold text-foreground hover:text-mint"
                    >
                      {proj.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {proj.votes_count} votes · {proj.collaborations_count}{' '}
                      collaborations
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/projects/${proj.slug}/edit` as Route}
                      className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:border-mint/50"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/projects/${proj.slug}` as Route}
                      className="rounded-lg bg-elevated px-3 py-1.5 text-xs font-medium text-mint"
                    >
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'collaborations' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
            <h2 className="text-base font-semibold">
              Received Proposals ({receivedCollabs.length})
            </h2>
            {receivedCollabs.length === 0 ? (
              <p className="text-sm text-muted">No incoming proposals yet.</p>
            ) : (
              receivedCollabs.map((c) => (
                <Link
                  key={c.id}
                  href={`/collaborations/${c.id}` as Route}
                  className="block rounded-xl border border-line bg-ink/50 p-4 hover:border-mint/40"
                >
                  <Badge tone="mint">{c.status}</Badge>
                  <p className="mt-2 font-semibold text-foreground">
                    {c.title}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {c.project?.name ?? 'Project'} ·{' '}
                    {formatRelativeDate(c.updated_at)}
                  </p>
                </Link>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
            <h2 className="text-base font-semibold">
              Sent Proposals ({sentCollabs.length})
            </h2>
            {sentCollabs.length === 0 ? (
              <p className="text-sm text-muted">No sent proposals yet.</p>
            ) : (
              sentCollabs.map((c) => (
                <Link
                  key={c.id}
                  href={`/collaborations/${c.id}` as Route}
                  className="block rounded-xl border border-line bg-ink/50 p-4 hover:border-mint/40"
                >
                  <Badge tone="indigo">{c.status}</Badge>
                  <p className="mt-2 font-semibold text-foreground">
                    {c.title}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {c.project?.name ?? 'Project'} ·{' '}
                    {formatRelativeDate(c.updated_at)}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'saved' && (
        <div>
          {savedProjects.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No saved projects"
              description="Bookmark interesting technology projects from the marketplace to keep track of them here."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {savedProjects.map((entry, idx) =>
                entry.project ? (
                  <Link
                    key={entry.project.id || idx}
                    href={`/projects/${entry.project.slug}` as Route}
                    className="rounded-2xl border border-line bg-panel p-5 hover:border-mint/40"
                  >
                    <Badge tone="default">{entry.project.dev_status}</Badge>
                    <h3 className="mt-2 font-semibold text-foreground">
                      {entry.project.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      {entry.project.tagline}
                    </p>
                  </Link>
                ) : null
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'wallets' && (
        <div className="rounded-2xl border border-line bg-panel p-6">
          <WalletVerificationPanel initialWallets={fullProfile.wallets} />
        </div>
      )}

      {tab === 'settings' && <ProfileEditor initial={fullProfile} />}
    </div>
  );
}
