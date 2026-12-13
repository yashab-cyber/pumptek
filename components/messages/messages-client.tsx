'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';

type ConversationSummary = {
  id: string;
  last_message_at: string;
  participants: Array<{
    user_id: string;
    last_read_at: string;
    user: {
      id: string;
      username: string | null;
      display_name: string | null;
      primary_role: string;
    } | null;
  }>;
};

type MessageItem = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export function MessagesClient({
  currentUserId,
  conversations,
  initialActiveId,
  initialMessages,
  blockedUserIds: initialBlocked,
}: {
  currentUserId: string;
  conversations: ConversationSummary[];
  initialActiveId: string | null;
  initialMessages: MessageItem[];
  blockedUserIds: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [activeId, setActiveId] = React.useState<string | null>(
    initialActiveId
  );
  const [messages, setMessages] = React.useState<MessageItem[]>(initialMessages);
  const [loadingThread, setLoadingThread] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [blockedIds, setBlockedIds] = React.useState<string[]>(initialBlocked);
  const [blockDialogOpen, setBlockDialogOpen] = React.useState(false);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;
  const otherParticipant = activeConv?.participants.find(
    (p) => p.user_id !== currentUserId
  );
  const isBlocked = otherParticipant
    ? blockedIds.includes(otherParticipant.user_id)
    : false;

  async function selectConversation(id: string) {
    setActiveId(id);
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/conversations/${id}/messages`);
      const json = await res.json();
      if (res.ok) {
        setMessages(json.data);
      }
    } finally {
      setLoadingThread(false);
    }
  }

  React.useEffect(() => {
    if (!activeId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`messages:${activeId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeId}`,
        },
        (payload) => {
          const next = payload.new as MessageItem;
          setMessages((prev) =>
            prev.some((m) => m.id === next.id) ? prev : [...prev, next]
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeId]);

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${activeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Message not sent',
          description: json.error ?? 'Failed to send message.',
          tone: 'error',
        });
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === json.data.id) ? prev : [...prev, json.data]
      );
      setDraft('');
    } finally {
      setSending(false);
    }
  }

  async function toggleBlock() {
    if (!otherParticipant) return;
    const targetId = otherParticipant.user_id;
    const method = isBlocked ? 'DELETE' : 'POST';
    const res = await fetch(`/api/users/${targetId}/block`, { method });
    if (res.ok) {
      setBlockedIds((prev) =>
        isBlocked ? prev.filter((id) => id !== targetId) : [...prev, targetId]
      );
      setBlockDialogOpen(false);
      toast({
        title: isBlocked ? 'User unblocked' : 'User blocked',
        tone: 'info',
      });
      router.refresh();
    }
  }

  async function reportConversation() {
    if (!activeId) return;
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'MESSAGE',
        targetId: activeId,
        reason: 'Abusive or suspicious direct messages',
      }),
    });
    if (res.ok) {
      toast({ title: 'Conversation reported to moderators', tone: 'success' });
    }
  }

  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No direct conversations yet"
        description="Visit any Developer or Pump.fun Creator profile and click Message to start a 1:1 conversation."
      />
    );
  }

  return (
    <div className="grid min-h-[540px] overflow-hidden rounded-3xl border border-line bg-panel md:grid-cols-[280px_1fr]">
      <aside className="border-b border-line md:border-b-0 md:border-r">
        <div className="border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted">
          Conversations ({conversations.length})
        </div>
        <div className="divide-y divide-line/60">
          {conversations.map((conv) => {
            const partner = conv.participants.find(
              (p) => p.user_id !== currentUserId
            );
            const selected = conv.id === activeId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => selectConversation(conv.id)}
                className={`w-full px-4 py-3.5 text-left transition ${
                  selected ? 'bg-elevated' : 'hover:bg-white/[0.03]'
                }`}
              >
                <p className="truncate text-sm font-semibold text-foreground">
                  {partner?.user?.display_name ??
                    partner?.user?.username ??
                    'Member'}
                </p>
                <p className="mt-0.5 flex items-center justify-between text-[11px] text-muted">
                  <span>{partner?.user?.primary_role ?? 'USER'}</span>
                  <span>{formatRelativeDate(conv.last_message_at)}</span>
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="flex flex-col">
        {activeConv && otherParticipant ? (
          <>
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {otherParticipant.user?.display_name ??
                    otherParticipant.user?.username ??
                    'Member'}
                </p>
                <p className="text-[11px] text-muted">
                  Realtime encrypted TLS channel · Direct message
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reportConversation}
                >
                  <ShieldAlert size={13} />
                  Report
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    isBlocked ? toggleBlock() : setBlockDialogOpen(true)
                  }
                >
                  <Ban size={13} />
                  {isBlocked ? 'Unblock' : 'Block'}
                </Button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[420px]">
              {loadingThread ? (
                <p className="text-xs text-muted">Loading messages…</p>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted">
                  No messages yet. Say hello to start collaborating.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.sender_id === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-mint text-ink font-medium'
                            : 'border border-line bg-ink text-slate-200'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                        <p
                          className={`mt-1 text-[10px] ${
                            mine ? 'text-ink/70' : 'text-muted'
                          }`}
                        >
                          {formatRelativeDate(msg.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={sendMessage}
              className="flex gap-2 border-t border-line p-4"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isBlocked}
                placeholder={
                  isBlocked
                    ? 'You blocked this user. Unblock to message.'
                    : 'Type a message…'
                }
                className="flex-1 rounded-xl border border-line bg-ink/80 px-3.5 py-2.5 text-sm text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none disabled:opacity-50"
                required
              />
              <Button type="submit" loading={sending} disabled={isBlocked}>
                <Send size={14} />
                Send
              </Button>
            </form>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-sm text-muted">
            Select a conversation to view messages.
          </div>
        )}
      </div>

      <ConfirmDialog
        open={blockDialogOpen}
        onClose={() => setBlockDialogOpen(false)}
        onConfirm={toggleBlock}
        title="Block this user?"
        description="Blocked users cannot send you direct messages until you unblock them."
        confirmLabel="Block User"
      />
    </div>
  );
}
