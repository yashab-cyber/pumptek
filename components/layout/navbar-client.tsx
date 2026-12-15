'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  Bell,
  Compass,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Rocket,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Brand } from '@/components/brand';
import {
  PUMPTEK_X_HANDLE,
  PUMPTEK_X_URL,
  XLogoIcon,
} from '@/components/profiles/x-account-link';
import { Badge } from '@/components/ui/badge';

export type NavUserSummary = {
  id: string;
  username: string | null;
  displayName: string | null;
  primaryRole: string;
  isModeratorOrAdmin: boolean;
  unreadNotifications: number;
};

type NavItem = {
  href: Route;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
};

const NAV_ITEMS: NavItem[] = [
  { href: '/projects', label: 'Projects', icon: Compass },
  { href: '/developers', label: 'Developers', icon: Users },
  { href: '/creators', label: 'Creators', icon: Sparkles },
  { href: '/collaborate', label: 'Collaborate', icon: Handshake },
  { href: '/launches', label: 'Launches', icon: Rocket },
  { href: '/community', label: 'Community', icon: MessageSquare },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
];

export function NavbarClient({ user }: { user: NavUserSummary | null }) {
  return (
    <NavbarClientInner
      key={user ? `${user.id}:${user.unreadNotifications}` : 'anon'}
      user={user}
    />
  );
}

function NavbarClientInner({ user }: { user: NavUserSummary | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(
    user?.unreadNotifications ?? 0
  );
  const [signingOut, setSigningOut] = React.useState(false);

  React.useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    const supabase = createClient();

    async function refreshUnreadCount() {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId!)
        .is('read_at', null);
      if (typeof count === 'number') setUnreadCount(count);
    }

    function handleLocalUnreadUpdate(event: Event) {
      const custom = event as CustomEvent<number>;
      if (typeof custom.detail === 'number') {
        setUnreadCount(custom.detail);
      }
    }

    window.addEventListener(
      'pumptek:notifications-unread',
      handleLocalUnreadUpdate
    );

    const channel = supabase
      .channel(`navbar-notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          setUnreadCount((count) => count + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        refreshUnreadCount
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        refreshUnreadCount
      )
      .subscribe();

    return () => {
      window.removeEventListener(
        'pumptek:notifications-unread',
        handleLocalUnreadUpdate
      );
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setMobileOpen(false);
      router.push('/');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-ink/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 xl:gap-4">
        <div className="flex min-w-0 items-center gap-3 xl:gap-6">
          <Brand />
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            {NAV_ITEMS.map(({ href, label }) => {
              const active =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'whitespace-nowrap rounded-lg px-2 py-1.5 text-[13px] transition xl:px-3 xl:text-sm',
                    active
                      ? 'bg-elevated font-medium text-mint'
                      : 'text-muted hover:bg-white/5 hover:text-foreground'
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2.5">
          {user ? (
            <>
              <Link
                href="/projects/new"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-mint px-2.5 py-2 text-xs font-semibold text-ink transition hover:bg-emerald-300 xl:px-3.5"
              >
                <Plus size={14} />
                New Project
              </Link>
              <Link
                href="/collaborations"
                className="hidden whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium text-muted hover:bg-white/5 hover:text-foreground xl:inline-flex"
              >
                Collabs
              </Link>
              <Link
                href="/messages"
                aria-label="Messages"
                className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-foreground xl:p-2"
              >
                <MessageSquare size={18} />
              </Link>
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-foreground xl:p-2"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-mint px-1 text-[10px] font-bold text-ink">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              {user.isModeratorOrAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-indigoAccent/30 bg-indigoAccent/10 px-2 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigoAccent/20 xl:px-2.5"
                >
                  <Shield size={13} />
                  Admin
                </Link>
              )}
              <Link
                href="/dashboard"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-panel px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-mint/50 xl:px-3"
              >
                <LayoutDashboard size={14} className="shrink-0 text-mint" />
                <span className="max-w-[88px] truncate xl:max-w-[110px]">
                  {user.displayName ?? user.username ?? 'Dashboard'}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign out"
                className="shrink-0 rounded-lg border border-line p-1.5 text-muted transition hover:border-rose-500/40 hover:text-rose-300 xl:p-2"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="whitespace-nowrap rounded-xl border border-line px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-mint/50 xl:px-3.5 xl:py-2 xl:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-mint px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-emerald-300 xl:px-4 xl:py-2 xl:text-sm"
              >
                Join PumpTek
                <ArrowUpRight size={15} />
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {user && (
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-muted hover:text-foreground"
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-mint px-1 text-[10px] font-bold text-ink">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="rounded-lg border border-line bg-panel p-2 text-foreground"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-line bg-panel px-4 py-4 lg:hidden">
          <nav className="grid gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm',
                    active
                      ? 'bg-elevated font-semibold text-mint'
                      : 'text-muted hover:bg-white/5 hover:text-foreground'
                  )}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-line pt-4">
            {user ? (
              <div className="grid gap-2">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-xs text-muted">
                    Signed in as{' '}
                    <strong className="text-foreground">
                      {user.displayName ?? user.username ?? 'Member'}
                    </strong>
                  </span>
                  <Badge tone="mint">{user.primaryRole}</Badge>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-sm font-medium"
                >
                  <LayoutDashboard size={16} className="text-mint" />
                  Dashboard
                </Link>
                <Link
                  href="/projects/new"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl bg-mint px-3.5 py-2.5 text-sm font-semibold text-ink"
                >
                  <Plus size={16} />
                  Publish Project
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/collaborations"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-line px-3 py-2 text-center text-xs font-medium"
                  >
                    Collaborations
                  </Link>
                  <Link
                    href="/messages"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-line px-3 py-2 text-center text-xs font-medium"
                  >
                    Messages
                  </Link>
                </div>
                {user.isModeratorOrAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-indigoAccent/30 bg-indigoAccent/10 px-3 py-2 text-xs font-medium text-indigo-300"
                  >
                    <Shield size={14} />
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="mt-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200"
                >
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-line px-4 py-2.5 text-center text-sm font-medium"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-mint px-4 py-2.5 text-center text-sm font-semibold text-ink"
                >
                  Join PumpTek
                </Link>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 border-t border-line/60 pt-3 text-xs text-muted">
              <Link
                href="/help"
                onClick={() => setMobileOpen(false)}
                className="hover:text-mint"
              >
                Help Center
              </Link>
              <Link
                href="/privacy"
                onClick={() => setMobileOpen(false)}
                className="hover:text-mint"
              >
                Privacy
              </Link>
              <Link
                href="/terms"
                onClick={() => setMobileOpen(false)}
                className="hover:text-mint"
              >
                Terms
              </Link>
              <a
                href={PUMPTEK_X_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1 hover:text-mint"
              >
                <XLogoIcon size={12} />
                <span>@{PUMPTEK_X_HANDLE}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
