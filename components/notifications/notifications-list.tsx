'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Flag,
  Handshake,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { createClient } from '@/lib/supabase/client';
import { cn, formatRelativeDate } from '@/lib/utils';
import type { Tables } from '@/types/database';

export type NotificationRecord = Tables<'notifications'>;

type FilterKey = 'all' | 'unread' | 'proposals' | 'messages' | 'social' | 'system';

type NotificationMeta = {
  label: string;
  tone: BadgeTone;
  category: Exclude<FilterKey, 'all' | 'unread'>;
  icon: React.ComponentType<{ className?: string }>;
};

const NOTIFICATION_META: Record<string, NotificationMeta> = {
  COLLABORATION_REQUEST: {
    label: 'Proposal',
    tone: 'indigo',
    category: 'proposals',
    icon: Handshake,
  },
  PROPOSAL_UPDATED: {
    label: 'Proposal update',
    tone: 'indigo',
    category: 'proposals',
    icon: FileEdit,
  },
  PROPOSAL_APPROVED: {
    label: 'Approved',
    tone: 'emerald',
    category: 'proposals',
    icon: CheckCircle2,
  },
  MILESTONE_UPDATE: {
    label: 'Milestone',
    tone: 'mint',
    category: 'proposals',
    icon: Flag,
  },
  NEW_MESSAGE: {
    label: 'Message',
    tone: 'mint',
    category: 'messages',
    icon: MessageSquare,
  },
  PROJECT_COMMENT: {
    label: 'Comment & mention',
    tone: 'indigo',
    category: 'social',
    icon: MessageCircle,
  },
  NEW_FOLLOWER: {
    label: 'Follower',
    tone: 'emerald',
    category: 'social',
    icon: UserPlus,
  },
  ANNOUNCEMENT: {
    label: 'Announcement',
    tone: 'amber',
    category: 'system',
    icon: Megaphone,
  },
  SYSTEM: {
    label: 'Activity',
    tone: 'default',
    category: 'system',
    icon: Sparkles,
  },
};

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'proposals', label: 'Proposals & Collabs' },
  { key: 'messages', label: 'Messages' },
  { key: 'social', label: 'Follows & Comments' },
  { key: 'system', label: 'Launches & System' },
];

function getNotificationMeta(type: string): NotificationMeta {
  return (
    NOTIFICATION_META[type] ?? {
      label: type.replace(/_/g, ' '),
      tone: 'default',
      category: 'system',
      icon: Bell,
    }
  );
}

function matchesFilter(item: NotificationRecord, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'unread') return !item.read_at;
  return getNotificationMeta(item.type).category === filter;
}

export function NotificationsList({
  initialItems,
  userId,
}: {
  initialItems: NotificationRecord[];
  userId: string;
}) {
  const [items, setItems] = React.useState<NotificationRecord[]>(initialItems);
  const [filter, setFilter] = React.useState<FilterKey>('all');
  const [markingId, setMarkingId] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [clearingId, setClearingId] = React.useState<string | null>(null);
  const [clearingBulk, setClearingBulk] = React.useState<'read' | 'all' | null>(
    null
  );
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const emitUnreadCount = React.useCallback((nextItems: NotificationRecord[]) => {
    if (typeof window !== 'undefined') {
      const nextUnread = nextItems.filter((item) => !item.read_at).length;
      window.dispatchEvent(
        new CustomEvent('pumptek:notifications-unread', { detail: nextUnread })
      );
    }
  }, []);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-inbox:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationRecord;
          setItems((prev) =>
            prev.some((row) => row.id === incoming.id) ? prev : [incoming, ...prev]
          );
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
        (payload) => {
          const updated = payload.new as NotificationRecord;
          setItems((prev) =>
            prev.map((row) => (row.id === updated.id ? updated : row))
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const removedId = (payload.old as { id?: string } | null)?.id;
          if (!removedId) return;
          setItems((prev) => prev.filter((row) => row.id !== removedId));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = React.useMemo(
    () => items.filter((item) => !item.read_at).length,
    [items]
  );
  const readCount = items.length - unreadCount;

  const filterCounts = React.useMemo(() => {
    const counts: Record<FilterKey, number> = {
      all: items.length,
      unread: 0,
      proposals: 0,
      messages: 0,
      social: 0,
      system: 0,
    };
    for (const item of items) {
      if (!item.read_at) counts.unread += 1;
      counts[getNotificationMeta(item.type).category] += 1;
    }
    return counts;
  }, [items]);

  const visibleItems = React.useMemo(
    () => items.filter((item) => matchesFilter(item, filter)),
    [items, filter]
  );

  async function markAll() {
    setMarkingAll(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(json?.error ?? 'Unable to mark notifications as read.');
        return;
      }
      const now = new Date().toISOString();
      setItems((prev) => {
        const next = prev.map((item) => ({ ...item, read_at: item.read_at ?? now }));
        emitUnreadCount(next);
        return next;
      });
    } catch {
      setErrorMessage('Network error while marking notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  }

  async function markRead(id: string) {
    setMarkingId(id);
    setErrorMessage(null);
    const now = new Date().toISOString();
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(json?.error ?? 'Unable to update notification status.');
        return;
      }
      setItems((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, read_at: item.read_at ?? now } : item
        );
        emitUnreadCount(next);
        return next;
      });
    } catch {
      setErrorMessage('Network error while updating notification.');
    } finally {
      setMarkingId(null);
    }
  }

  async function clearOne(id: string) {
    setClearingId(id);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(json?.error ?? 'Unable to clear notification.');
        return;
      }
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== id);
        emitUnreadCount(next);
        return next;
      });
    } catch {
      setErrorMessage('Network error while clearing notification.');
    } finally {
      setClearingId(null);
    }
  }

  async function clearReadNotifications() {
    setClearingBulk('read');
    setErrorMessage(null);
    try {
      const res = await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearRead: true }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(json?.error ?? 'Unable to clear read notifications.');
        return;
      }
      setItems((prev) => {
        const next = prev.filter((item) => !item.read_at);
        emitUnreadCount(next);
        return next;
      });
    } catch {
      setErrorMessage('Network error while clearing read notifications.');
    } finally {
      setClearingBulk(null);
    }
  }

  async function clearAllNotifications() {
    setClearingBulk('all');
    setErrorMessage(null);
    try {
      const res = await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearAll: true }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(json?.error ?? 'Unable to clear notifications.');
        return;
      }
      setItems([]);
      emitUnreadCount([]);
      setClearAllConfirmOpen(false);
    } catch {
      setErrorMessage('Network error while clearing notifications.');
    } finally {
      setClearingBulk(null);
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="You're all caught up"
        description="Follows, proposal updates, collaboration milestones, comments, mentions, direct messages, upvotes, reactions, token launches, achievements, and platform announcements appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter notifications"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FILTER_OPTIONS.map((option) => {
            const count = filterCounts[option.key];
            const active = filter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(option.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-mint/40 bg-mint/10 text-mint'
                    : 'border-line bg-panel text-muted hover:border-mint/40 hover:text-foreground'
                )}
              >
                <span>{option.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px]',
                    active ? 'bg-mint/20 text-mint' : 'bg-elevated text-slate-400'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={markingAll}
            disabled={unreadCount === 0 || clearingBulk !== null}
            onClick={markAll}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={clearingBulk === 'read'}
            disabled={readCount === 0 || clearingBulk !== null}
            onClick={clearReadNotifications}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear read{readCount > 0 ? ` (${readCount})` : ''}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={items.length === 0 || clearingBulk !== null}
            onClick={() => setClearAllConfirmOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear all
          </Button>
        </div>
      </div>

      {errorMessage && (
        <ErrorState
          title="Could not update notification"
          message={errorMessage}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setErrorMessage(null)}
            >
              Dismiss
            </Button>
          }
        />
      )}

      {visibleItems.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications in this filter"
          description="Try switching back to All to inspect other account activity."
          action={
            <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
              View all notifications
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const meta = getNotificationMeta(item.type);
            const Icon = meta.icon;
            const isUnread = !item.read_at;

            return (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-start sm:justify-between',
                  isUnread
                    ? 'border-mint/35 bg-elevated/90'
                    : 'border-line bg-panel/90'
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={cn(
                      'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
                      isUnread
                        ? 'border-mint/30 bg-mint/10 text-mint'
                        : 'border-line bg-elevated text-muted'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      {isUnread && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-mint"
                          aria-label="Unread notification"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                          New
                        </span>
                      )}
                      <span className="text-xs text-muted">
                        {formatRelativeDate(item.created_at)}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{item.title}</p>
                    {item.body && (
                      <p className="text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">{item.body}</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {item.href && (
                    <Link
                      href={item.href as Route}
                      onClick={() => {
                        if (isUnread) {
                          void markRead(item.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-mint/40 hover:text-mint"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  {isUnread && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={markingId === item.id}
                      onClick={() => markRead(item.id)}
                    >
                      Mark read
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Clear notification"
                    title="Clear notification"
                    loading={clearingId === item.id}
                    disabled={clearingBulk !== null}
                    className="px-2 text-muted hover:text-rose-300"
                    onClick={() => clearOne(item.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={clearAllConfirmOpen}
        onClose={() => setClearAllConfirmOpen(false)}
        onConfirm={clearAllNotifications}
        loading={clearingBulk === 'all'}
        title="Clear all notifications?"
        description="This permanently removes all notifications from your inbox."
        confirmLabel="Clear all"
      />
    </div>
  );
}
