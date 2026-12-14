'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  Check,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ReferralOverview } from '@/lib/services/referrals.service';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';

const emptySubscribe = () => () => {};
const configuredOrigin = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(
  /\/+$/,
  ''
);

export function ReferralPanel({
  overview,
  followersCount,
  compact = false,
  onOpenTab,
}: {
  overview: ReferralOverview;
  followersCount: number;
  compact?: boolean;
  onOpenTab?: () => void;
}) {
  const { toast } = useToast();
  const origin = React.useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => configuredOrigin
  );
  const [copiedKey, setCopiedKey] = React.useState<'link' | 'code' | null>(null);

  const referralCode = overview.referralCode;
  const relativeLink = `/register?ref=${encodeURIComponent(referralCode)}`;
  const fullLink = origin ? `${origin}${relativeLink}` : relativeLink;

  async function handleCopy(value: string, key: 'link' | 'code', label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast({
        title: `${label} copied`,
        description: 'Share it with builders and Pump.fun creators to earn +5 XP per verified signup.',
        tone: 'success',
      });
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      toast({
        title: 'Clipboard unavailable',
        description: 'Select and copy your referral link manually.',
        tone: 'error',
      });
    }
  }

  if (compact) {
    return (
      <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Gift size={17} className="text-mint" />
            Invite &amp; Earn (+5 XP per referral)
          </h2>
          {onOpenTab && (
            <button
              type="button"
              onClick={onOpenTab}
              className="text-xs font-medium text-mint hover:underline"
            >
              Manage referrals →
            </button>
          )}
        </div>

        <p className="text-xs leading-5 text-muted">
          Gain <strong className="text-foreground">+1 XP</strong> for each unique
          profile follower and{' '}
          <strong className="text-foreground">+5 XP</strong> for every new
          verified member who joins through your referral link.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 truncate rounded-xl border border-line bg-ink px-3.5 py-2 font-mono text-xs text-slate-200">
            {fullLink}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleCopy(fullLink, 'link', 'Referral link')}
            disabled={!referralCode}
          >
            {copiedKey === 'link' ? <Check size={14} /> : <Copy size={14} />}
            {copiedKey === 'link' ? 'Copied' : 'Copy link'}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1 text-center">
          <div className="rounded-xl border border-line bg-ink/50 px-3 py-2.5">
            <p className="font-mono text-base font-bold text-mint">
              {overview.stats.totalCompleted}
            </p>
            <p className="text-[11px] text-muted">Joined</p>
          </div>
          <div className="rounded-xl border border-line bg-ink/50 px-3 py-2.5">
            <p className="font-mono text-base font-bold text-foreground">
              +{overview.stats.totalXpEarned} XP
            </p>
            <p className="text-[11px] text-muted">Referral XP</p>
          </div>
          <div className="rounded-xl border border-line bg-ink/50 px-3 py-2.5">
            <p className="font-mono text-base font-bold text-indigoAccent">
              {followersCount}
            </p>
            <p className="text-[11px] text-muted">Followers (+1 XP)</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="w-full min-w-0 max-w-full rounded-2xl border border-line bg-panel p-4 sm:p-6 space-y-5">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">+5 XP per verified referral</Badge>
              <Badge tone="indigo">+1 XP per follower</Badge>
            </div>
            <h2 className="mt-3 text-lg font-bold text-foreground sm:text-xl">
              Referral Program &amp; Community Growth
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
              Invite builders, open-source maintainers, and Pump.fun creators. You
              earn <strong className="text-foreground">+5 XP / REP</strong> once
              each referred account completes verification, plus{' '}
              <strong className="text-foreground">+1 XP / REP</strong> for every
              unique user who follows your profile.
            </p>
          </div>

          {overview.referredBy && (
            <div className="w-full min-w-0 rounded-xl border border-mint/25 bg-mint/10 px-3.5 py-2.5 text-xs sm:w-auto sm:shrink-0">
              <p className="text-[11px] text-muted">Joined via referral from</p>
              <p className="mt-0.5 truncate font-semibold text-foreground">
                {overview.referredBy.displayName ??
                  (overview.referredBy.username
                    ? `@${overview.referredBy.username}`
                    : 'PumpTek Member')}
              </p>
            </div>
          )}
        </div>

        <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:gap-3">
          <div className="w-full min-w-0 max-w-full space-y-1.5">
            <label
              htmlFor="referral-invite-link"
              className="block text-xs font-medium text-muted"
            >
              Your Referral Link
            </label>
            <div className="flex w-full min-w-0 max-w-full flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id="referral-invite-link"
                type="text"
                readOnly
                value={fullLink}
                onFocus={(e) => e.currentTarget.select()}
                className="box-border block w-full min-w-0 max-w-full truncate rounded-xl border border-line bg-ink px-3.5 py-2.5 font-mono text-xs text-slate-200 focus:border-mint focus:outline-none sm:flex-1"
              />
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => handleCopy(fullLink, 'link', 'Referral link')}
                disabled={!referralCode}
                className="w-full max-w-full justify-center whitespace-nowrap sm:w-auto sm:shrink-0"
              >
                {copiedKey === 'link' ? <Check size={15} /> : <Copy size={15} />}
                {copiedKey === 'link' ? 'Copied' : 'Copy Invite Link'}
              </Button>
            </div>
          </div>

          <div className="w-full min-w-0 max-w-full space-y-1.5 md:w-auto">
            <label className="block text-xs font-medium text-muted">
              Referral Code
            </label>
            <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:flex-nowrap">
              <span className="min-w-0 max-w-full flex-1 break-all rounded-xl border border-line bg-ink px-3.5 py-2.5 font-mono text-xs font-semibold text-mint sm:flex-none sm:break-normal">
                {referralCode || '—'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => handleCopy(referralCode, 'code', 'Referral code')}
                disabled={!referralCode}
                className="shrink-0 justify-center"
              >
                {copiedKey === 'code' ? <Check size={14} /> : <Copy size={14} />}
                Copy
              </Button>
            </div>
          </div>
        </div>

        <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0 rounded-xl border border-line bg-ink/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="min-w-0">Successful Referrals</span>
              <UserCheck size={15} className="shrink-0 text-mint" />
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-mint sm:text-2xl">
              {overview.stats.totalCompleted}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-line bg-ink/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="min-w-0">Pending Verification</span>
              <UserPlus size={15} className="shrink-0 text-indigoAccent" />
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-foreground sm:text-2xl">
              {overview.stats.totalPending}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-line bg-ink/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="min-w-0">Referral XP Earned</span>
              <Sparkles size={15} className="shrink-0 text-mint" />
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-foreground sm:text-2xl">
              +{overview.stats.totalXpEarned} XP
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-line bg-ink/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="min-w-0">Profile Followers</span>
              <Users size={15} className="shrink-0 text-indigoAccent" />
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-foreground sm:text-2xl">
              {followersCount}{' '}
              <span className="text-xs font-normal text-muted">(+1 XP ea)</span>
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-start gap-2 rounded-xl border border-line/70 bg-ink/40 px-3.5 py-3 text-xs leading-5 text-muted sm:px-4">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-mint" />
          <p className="min-w-0">
            Anti-abuse protection: rewards require a verified new account signup
            and are granted at most once per referred member or unique follower.
            Self-referrals and existing accounts are excluded.
          </p>
        </div>
      </div>

      <div className="w-full min-w-0 max-w-full rounded-2xl border border-line bg-panel p-4 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-foreground">
          Invited Members ({overview.referrals.length})
        </h3>

        {overview.referrals.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="No referrals yet"
            description="Copy your referral link above and share it with software builders or Pump.fun creators to earn +5 XP for each verified join."
          />
        ) : (
          <div className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line bg-ink/40">
            {overview.referrals.map((entry) => {
              const name =
                entry.referredUser?.displayName ??
                (entry.referredUser?.username
                  ? `@${entry.referredUser.username}`
                  : 'PumpTek Member');
              const profileHref = entry.referredUser?.username
                ? (`/u/${entry.referredUser.username}` as Route)
                : null;
              const isCompleted = entry.status === 'COMPLETED';

              return (
                <div
                  key={entry.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-3.5 py-3.5 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-elevated text-xs font-bold text-mint">
                      {name[0]?.toUpperCase() ?? 'P'}
                    </div>
                    <div className="min-w-0">
                      {profileHref ? (
                        <Link
                          href={profileHref}
                          className="block truncate text-sm font-semibold text-foreground hover:text-mint"
                        >
                          {name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-semibold text-foreground">
                          {name}
                        </p>
                      )}
                      <p className="truncate text-[11px] text-muted">
                        {entry.referredUser?.username
                          ? `@${entry.referredUser.username} · `
                          : ''}
                        Joined {formatRelativeDate(entry.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge tone={isCompleted ? 'emerald' : 'indigo'}>
                      {isCompleted ? 'Completed' : 'Pending Verification'}
                    </Badge>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isCompleted ? 'text-mint' : 'text-muted'
                      }`}
                    >
                      {isCompleted ? `+${entry.rewardXp} XP` : '0 XP yet'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
