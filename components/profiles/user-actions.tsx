'use client';

import * as React from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { MessageSquare, UserCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function UserFollowButton({
  targetUserId,
  initialFollowing,
  initialCount,
  isAuthenticated,
}: {
  targetUserId: string;
  initialFollowing: boolean;
  initialCount: number;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [following, setFollowing] = React.useState(initialFollowing);
  const [count, setCount] = React.useState(initialCount);
  const [loading, setLoading] = React.useState(false);

  async function toggle() {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${targetUserId}/follow`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Error', description: json.error, tone: 'error' });
        return;
      }
      const next = Boolean(json.data.following);
      setFollowing(next);
      setCount((c) => Math.max(0, c + (next ? 1 : -1)));
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={following ? 'secondary' : 'outline'}
      size="sm"
      loading={loading}
      onClick={toggle}
    >
      {following ? <UserCheck size={14} /> : <UserPlus size={14} />}
      {following ? 'Following' : 'Follow'} ({count})
    </Button>
  );
}

export function StartMessageButton({
  recipientUserId,
  isAuthenticated,
}: {
  recipientUserId: string;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(false);

  async function openConversation() {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientUserId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Messaging unavailable',
          description: json.error ?? 'Could not open conversation.',
          tone: 'error',
        });
        return;
      }
      router.push(`/messages?c=${json.data.conversationId}` as Route);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="primary" size="sm" loading={loading} onClick={openConversation}>
      <MessageSquare size={14} />
      Message
    </Button>
  );
}
