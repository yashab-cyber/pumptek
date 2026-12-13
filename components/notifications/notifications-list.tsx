'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export function NotificationsList({
  initialItems,
}: {
  initialItems: NotificationRow[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [busy, setBusy] = React.useState(false);

  async function markAllRead() {
    setBusy(true);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) {
        const now = new Date().toISOString();
        setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function markOneRead(id: string) {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationId: id }),
    });
    setItems((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n
      )
    );
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="You're all caught up"
        description="Notifications appear here for collaboration requests, proposal updates, approvals, messages, and milestones."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" loading={busy} onClick={markAllRead}>
          <CheckCheck size={14} />
          Mark all read
        </Button>
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
              item.read_at ? 'opacity-75' : 'bg-mint/[0.03]'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {!item.read_at && (
                  <span className="h-2 w-2 rounded-full bg-mint" />
                )}
                <Badge tone="default">{item.type.replace(/_/g, ' ')}</Badge>
                <span className="text-xs text-muted">
                  {formatRelativeDate(item.created_at)}
                </span>
              </div>
              <p className="text-sm font-semibold text-foreground">
                {item.title}
              </p>
              <p className="text-xs text-muted">{item.body}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {item.href && (
                <Link
                  href={item.href as Route}
                  onClick={() => !item.read_at && markOneRead(item.id)}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-mint hover:border-mint/50"
                >
                  Open
                </Link>
              )}
              {!item.read_at && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => markOneRead(item.id)}
                >
                  Read
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
