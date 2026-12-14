'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  ImagePlus,
  Link2,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  SquarePen,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn, formatRelativeDate } from '@/lib/utils';
import {
  ATTACHMENT_IMAGE_MIME_EXTENSIONS,
  extractUniqueMessageLinks,
  isSafeHttpUrl,
  tokenizeMessageLinks,
} from '@/lib/validation/media';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';

export type MessagingUser = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  primary_role: string;
  is_verified?: boolean;
};

type ConversationSummary = {
  id: string;
  last_message_at: string;
  participants: Array<{
    user_id: string;
    last_read_at: string;
    user: MessagingUser | null;
  }>;
  last_message: {
    id: string;
    sender_id: string;
    body: string;
    attachment_url?: string | null;
    attachment_type?: string | null;
    created_at: string;
  } | null;
};

type MessageItem = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  attachment_url?: string | null;
  attachment_type?: string | null;
  created_at: string;
};

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

function UserAvatar({
  user,
  size = 40,
}: {
  user: Pick<MessagingUser, 'display_name' | 'username' | 'avatar_url'> | null;
  size?: 32 | 40;
}) {
  const name = user?.display_name ?? user?.username ?? 'Member';
  const initial = name.slice(0, 1).toUpperCase();
  const dimClass = size === 32 ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm';

  if (user?.avatar_url) {
    return (
      <Image
        src={user.avatar_url}
        alt={name}
        width={size}
        height={size}
        unoptimized
        className={cn(
          dimClass,
          'shrink-0 rounded-full border border-line object-cover bg-ink'
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        dimClass,
        'grid shrink-0 place-items-center rounded-full border border-mint/30 bg-mint/10 font-bold text-mint'
      )}
    >
      {initial}
    </div>
  );
}

export function MessagesClient({
  currentUserId,
  initialConversations,
  discoverUsers,
  initialActiveId,
  initialMessages,
  blockedUserIds: initialBlocked,
}: {
  currentUserId: string;
  initialConversations: ConversationSummary[];
  discoverUsers: MessagingUser[];
  initialActiveId: string | null;
  initialMessages: MessageItem[];
  blockedUserIds: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [conversations, setConversations] =
    React.useState<ConversationSummary[]>(initialConversations);
  const [activeId, setActiveId] = React.useState<string | null>(
    initialActiveId
  );
  const [messages, setMessages] = React.useState<MessageItem[]>(initialMessages);
  const [loadingThread, setLoadingThread] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [draft, setDraft] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [blockedIds, setBlockedIds] = React.useState<string[]>(initialBlocked);
  const [blockDialogOpen, setBlockDialogOpen] = React.useState(false);

  const [newChatOpen, setNewChatOpen] = React.useState(false);
  const [userFilter, setUserFilter] = React.useState('');
  const [startingUserId, setStartingUserId] = React.useState<string | null>(
    null
  );

  const [pendingAttachment, setPendingAttachment] = React.useState<{
    url: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [uploadingAttachment, setUploadingAttachment] = React.useState(false);
  const [linkInputOpen, setLinkInputOpen] = React.useState(false);
  const [linkUrlInput, setLinkUrlInput] = React.useState('');
  const [lightboxImage, setLightboxImage] = React.useState<{
    url: string;
    caption?: string;
  } | null>(null);

  const activeIdRef = React.useRef<string | null>(activeId);
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  React.useEffect(() => {
    if (!activeId) return;
    messagesEndRef.current?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'end',
    });
  }, [activeId, messages.length]);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;
  const otherParticipant = activeConv?.participants.find(
    (p) => p.user_id !== currentUserId
  );
  const isBlocked = otherParticipant
    ? blockedIds.includes(otherParticipant.user_id)
    : false;

  const markConversationReadLocally = React.useCallback(
    (conversationId: string) => {
      const nowIso = new Date().toISOString();
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          return {
            ...conv,
            participants: conv.participants.map((p) =>
              p.user_id === currentUserId ? { ...p, last_read_at: nowIso } : p
            ),
          };
        })
      );
    },
    [currentUserId]
  );

  const clearPendingAttachment = React.useCallback(() => {
    setPendingAttachment((prev) => {
      if (prev?.previewUrl.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (
        pendingAttachment?.previewUrl.startsWith('blob:') &&
        typeof URL.revokeObjectURL === 'function'
      ) {
        URL.revokeObjectURL(pendingAttachment.previewUrl);
      }
    };
  }, [pendingAttachment]);

  async function selectConversation(id: string) {
    setActiveId(id);
    setLoadingThread(true);
    clearPendingAttachment();
    setLinkInputOpen(false);
    setLinkUrlInput('');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/messages?c=${id}`);
    }
    try {
      const res = await fetch(`/api/conversations/${id}/messages`);
      const json = await res.json();
      if (res.ok) {
        const fetched = (json.data ?? []) as MessageItem[];
        setMessages(fetched);
        markConversationReadLocally(id);
      } else {
        toast({
          title: 'Could not load conversation',
          description: json.error ?? 'Try again.',
          tone: 'error',
        });
      }
    } finally {
      setLoadingThread(false);
    }
  }

  function backToConversationList() {
    setActiveId(null);
    clearPendingAttachment();
    setLinkInputOpen(false);
    setLinkUrlInput('');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/messages');
    }
  }

  // Subscribe to realtime messages across user's conversations
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`user-messages:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const incoming = payload.new as MessageItem;
          const isOpenThread = activeIdRef.current === incoming.conversation_id;

          setConversations((prev) => {
            const exists = prev.some((c) => c.id === incoming.conversation_id);
            if (!exists) return prev;
            const nowIso = new Date().toISOString();
            const updated = prev.map((c) => {
              if (c.id !== incoming.conversation_id) return c;
              return {
                ...c,
                last_message_at: incoming.created_at,
                last_message: {
                  id: incoming.id,
                  sender_id: incoming.sender_id,
                  body: incoming.body,
                  attachment_url: incoming.attachment_url ?? null,
                  attachment_type: incoming.attachment_type ?? null,
                  created_at: incoming.created_at,
                },
                participants:
                  isOpenThread || incoming.sender_id === currentUserId
                    ? c.participants.map((p) =>
                        p.user_id === currentUserId
                          ? { ...p, last_read_at: nowIso }
                          : p
                      )
                    : c.participants,
              };
            });
            return [...updated].sort(
              (a, b) =>
                new Date(b.last_message_at).getTime() -
                new Date(a.last_message_at).getTime()
            );
          });

          if (isOpenThread) {
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  async function uploadAttachmentFile(file: File) {
    if (!activeId || isBlocked || uploadingAttachment) return;

    if (!(file.type in ATTACHMENT_IMAGE_MIME_EXTENSIONS)) {
      toast({
        title: 'Unsupported file type',
        description: 'Only PNG, JPEG, WebP, and GIF images are supported.',
        tone: 'error',
      });
      return;
    }

    if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
      toast({
        title: 'Image too large',
        description: 'Image attachments must be 5MB or smaller.',
        tone: 'error',
      });
      return;
    }

    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`/api/conversations/${activeId}/attachments`, {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data?.url) {
        toast({
          title: 'Upload failed',
          description: json?.error ?? 'Could not upload image attachment.',
          tone: 'error',
        });
        return;
      }

      const previewUrl =
        typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : (json.data.url as string);

      setPendingAttachment((prev) => {
        if (
          prev?.previewUrl.startsWith('blob:') &&
          typeof URL.revokeObjectURL === 'function'
        ) {
          URL.revokeObjectURL(prev.previewUrl);
        }
        return {
          url: json.data.url as string,
          previewUrl,
          name: file.name || 'image',
        };
      });
    } catch {
      toast({
        title: 'Upload failed',
        description: 'Network error while uploading image.',
        tone: 'error',
      });
    } finally {
      setUploadingAttachment(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadAttachmentFile(file);
    }
  }

  function handleComposerPaste(
    event: React.ClipboardEvent<HTMLTextAreaElement>
  ) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void uploadAttachmentFile(file);
          return;
        }
      }
    }
  }

  function insertValidatedLink() {
    const raw = linkUrlInput.trim();
    if (!raw) return;

    const normalized =
      !raw.includes('://') && !raw.includes(':') ? `https://${raw}` : raw;

    if (!isSafeHttpUrl(normalized)) {
      toast({
        title: 'Invalid link URL',
        description: 'Only http:// and https:// links are allowed.',
        tone: 'error',
      });
      return;
    }

    setDraft((prev) => {
      const trimmedPrev = prev.trimEnd();
      return trimmedPrev ? `${trimmedPrev}\n${normalized}` : normalized;
    });
    setLinkUrlInput('');
    setLinkInputOpen(false);
  }

  async function sendMessage(event?: React.FormEvent) {
    event?.preventDefault();
    if (
      !activeId ||
      (!draft.trim() && !pendingAttachment) ||
      sending ||
      uploadingAttachment ||
      isBlocked
    ) {
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${activeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: draft.trim(),
          attachmentUrl: pendingAttachment?.url ?? null,
          attachmentType: pendingAttachment ? 'IMAGE' : null,
        }),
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
      const created = json.data as MessageItem;
      const nowIso = new Date().toISOString();
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === activeId
            ? {
                ...c,
                last_message_at: created.created_at,
                last_message: {
                  id: created.id,
                  sender_id: created.sender_id,
                  body: created.body,
                  attachment_url: created.attachment_url ?? null,
                  attachment_type: created.attachment_type ?? null,
                  created_at: created.created_at,
                },
                participants: c.participants.map((p) =>
                  p.user_id === currentUserId
                    ? { ...p, last_read_at: nowIso }
                    : p
                ),
              }
            : c
        );
        return [...updated].sort(
          (a, b) =>
            new Date(b.last_message_at).getTime() -
            new Date(a.last_message_at).getTime()
        );
      });
      setDraft('');
      clearPendingAttachment();
    } finally {
      setSending(false);
    }
  }

  async function startChatWithUser(recipientUserId: string) {
    setStartingUserId(recipientUserId);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientUserId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Could not start chat',
          description: json.error ?? 'Conversation unavailable.',
          tone: 'error',
        });
        return;
      }

      const conversationId = json.data.conversationId as string;
      const hydrated = json.data.conversation as Omit<
        ConversationSummary,
        'last_message'
      > | null;

      if (hydrated) {
        setConversations((prev) => {
          if (prev.some((c) => c.id === hydrated.id)) return prev;
          return [{ ...hydrated, last_message: null }, ...prev];
        });
      }

      setNewChatOpen(false);
      setUserFilter('');
      await selectConversation(conversationId);
    } finally {
      setStartingUserId(null);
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

  const filteredConversations = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const partner = conv.participants.find(
        (p) => p.user_id !== currentUserId
      )?.user;
      const name = (partner?.display_name ?? '').toLowerCase();
      const uname = (partner?.username ?? '').toLowerCase();
      const snippet = (conv.last_message?.body ?? '').toLowerCase();
      return name.includes(q) || uname.includes(q) || snippet.includes(q);
    });
  }, [conversations, currentUserId, searchQuery]);

  const filteredDiscoverUsers = React.useMemo(() => {
    const q = userFilter.trim().toLowerCase();
    if (!q) return discoverUsers;
    return discoverUsers.filter((u) => {
      const name = (u.display_name ?? '').toLowerCase();
      const uname = (u.username ?? '').toLowerCase();
      return name.includes(q) || uname.includes(q);
    });
  }, [discoverUsers, userFilter]);

  return (
    <>
      <div className="grid w-full min-w-0 grid-cols-1 grid-rows-[minmax(0,1fr)] h-[calc(100dvh-8.75rem)] min-h-[380px] max-h-[780px] overflow-hidden rounded-2xl border border-line bg-panel shadow-card sm:h-[calc(100dvh-11.25rem)] sm:min-h-[500px] sm:rounded-3xl md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[330px_minmax(0,1fr)]">
        {/* Left Sidebar: User Conversations List */}
        <aside
          className={cn(
            'flex min-h-0 min-w-0 flex-col border-line md:border-r',
            activeId ? 'hidden md:flex' : 'flex'
          )}
        >
          <div className="shrink-0 space-y-3 border-b border-line p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Chats
                </span>
                <Badge tone="default">{conversations.length}</Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNewChatOpen(true)}
              >
                <SquarePen size={13} />
                New chat
              </Button>
            </div>

            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users or messages…"
                aria-label="Search conversations"
                className="w-full rounded-xl border border-line bg-ink/80 py-2 pl-9 pr-3 text-base text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none sm:text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden divide-y divide-line/50">
            {filteredConversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <MessageSquare size={26} className="text-muted" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  {conversations.length === 0
                    ? 'No conversations yet'
                    : 'No matching chats'}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {conversations.length === 0
                    ? 'Start a chat with any developer or Pump.fun creator.'
                    : 'Try another name or @username.'}
                </p>
                {conversations.length === 0 && (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    onClick={() => setNewChatOpen(true)}
                  >
                    <SquarePen size={13} />
                    Start a conversation
                  </Button>
                )}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const partnerParticipant = conv.participants.find(
                  (p) => p.user_id !== currentUserId
                );
                const myParticipant = conv.participants.find(
                  (p) => p.user_id === currentUserId
                );
                const partner = partnerParticipant?.user ?? null;
                const selected = conv.id === activeId;
                const lastMsg = conv.last_message;
                const hasUnread = Boolean(
                  lastMsg &&
                    lastMsg.sender_id !== currentUserId &&
                    myParticipant &&
                    new Date(lastMsg.created_at).getTime() >
                      new Date(myParticipant.last_read_at).getTime()
                );

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => selectConversation(conv.id)}
                    className={cn(
                      'flex w-full min-w-0 items-center gap-3 overflow-hidden px-3.5 py-3 text-left transition sm:px-4 sm:py-3.5',
                      selected
                        ? 'bg-elevated border-l-2 border-l-mint'
                        : 'hover:bg-white/[0.03]'
                    )}
                  >
                    <div className="relative shrink-0">
                      <UserAvatar user={partner} size={40} />
                      {hasUnread && (
                        <span
                          aria-label="Unread message"
                          className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-panel bg-mint"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex min-w-0 items-center gap-1 truncate text-sm text-foreground',
                            hasUnread ? 'font-bold' : 'font-semibold'
                          )}
                        >
                          <span className="truncate">
                            {partner?.display_name ??
                              partner?.username ??
                              'Member'}
                          </span>
                          {partner?.is_verified && (
                            <CheckCircle2
                              size={12}
                              className="shrink-0 text-mint"
                            />
                          )}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted">
                          {formatRelativeDate(
                            lastMsg?.created_at ?? conv.last_message_at
                          )}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            'truncate text-xs',
                            hasUnread
                              ? 'font-medium text-slate-200'
                              : 'text-muted'
                          )}
                        >
                          {lastMsg
                            ? `${lastMsg.sender_id === currentUserId ? 'You: ' : ''}${
                                lastMsg.attachment_url
                                  ? lastMsg.body === 'Shared an image'
                                    ? 'Shared an image'
                                    : `Image: ${lastMsg.body}`
                                  : lastMsg.body
                              }`
                            : partner?.username
                              ? `@${partner.username} · Start chatting`
                              : 'Say hello to start chatting'}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Panel: Selected User Message Thread */}
        <section
          className={cn(
            'flex min-h-0 min-w-0 flex-col bg-ink/30',
            !activeId ? 'hidden md:flex' : 'flex'
          )}
        >
          {activeConv && otherParticipant ? (
            <>
              {/* Thread Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={backToConversationList}
                    aria-label="Back to conversations"
                    className="shrink-0 rounded-lg border border-line p-1.5 text-muted hover:text-foreground md:hidden"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <UserAvatar user={otherParticipant.user} size={40} />

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {otherParticipant.user?.username ? (
                        <Link
                          href={`/u/${otherParticipant.user.username}` as Route}
                          className="truncate text-sm font-semibold text-foreground hover:text-mint"
                        >
                          {otherParticipant.user.display_name ??
                            otherParticipant.user.username}
                        </Link>
                      ) : (
                        <span className="truncate text-sm font-semibold text-foreground">
                          {otherParticipant.user?.display_name ?? 'Member'}
                        </span>
                      )}
                      {otherParticipant.user?.is_verified && (
                        <CheckCircle2 size={13} className="shrink-0 text-mint" />
                      )}
                      <Badge tone="default" className="hidden shrink-0 sm:inline-flex">
                        {otherParticipant.user?.primary_role ?? 'MEMBER'}
                      </Badge>
                    </div>
                    <p className="truncate text-[11px] text-muted">
                      {otherParticipant.user?.username
                        ? `@${otherParticipant.user.username} · `
                        : ''}
                      Realtime chat
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Report conversation"
                    className="px-2 sm:px-3"
                    onClick={reportConversation}
                  >
                    <ShieldAlert size={14} />
                    <span className="hidden sm:inline">Report</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="px-2.5 sm:px-3"
                    onClick={() =>
                      isBlocked ? toggleBlock() : setBlockDialogOpen(true)
                    }
                  >
                    <Ban size={13} />
                    <span>{isBlocked ? 'Unblock' : 'Block'}</span>
                  </Button>
                </div>
              </div>

              {/* Scrollable Messages */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-3 sm:px-6 sm:py-5">
                {loadingThread ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted">
                    Loading conversation…
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                    <UserAvatar user={otherParticipant.user} size={40} />
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      Start chatting with{' '}
                      {otherParticipant.user?.display_name ??
                        otherParticipant.user?.username ??
                        'this user'}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-muted">
                      Send a message below to discuss a project, launch plan, or
                      collaboration proposal.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.sender_id === currentUserId;
                    const hasAttachment = Boolean(msg.attachment_url);
                    const hasCaption = !(
                      hasAttachment && msg.body.trim() === 'Shared an image'
                    );
                    const segments = hasCaption
                      ? tokenizeMessageLinks(msg.body)
                      : [];
                    const links = hasCaption
                      ? extractUniqueMessageLinks(msg.body)
                      : [];

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex min-w-0 items-end gap-2',
                          mine ? 'justify-end' : 'justify-start'
                        )}
                      >
                        {!mine && (
                          <UserAvatar user={otherParticipant.user} size={32} />
                        )}
                        <div
                          className={cn(
                            'min-w-0 max-w-[82%] space-y-2 rounded-2xl px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[68%] sm:px-4',
                            mine
                              ? 'rounded-br-sm bg-mint text-ink font-medium'
                              : 'rounded-bl-sm border border-line bg-panel text-slate-200'
                          )}
                        >
                          {hasAttachment && msg.attachment_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  url: msg.attachment_url!,
                                  caption: hasCaption ? msg.body : undefined,
                                })
                              }
                              aria-label="View shared image"
                              className="block overflow-hidden rounded-xl border border-black/15 bg-black/10 transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoAccent"
                            >
                              <Image
                                src={msg.attachment_url}
                                alt={hasCaption ? msg.body : 'Shared image attachment'}
                                width={360}
                                height={240}
                                unoptimized
                                className="max-h-64 w-auto max-w-full object-cover"
                              />
                            </button>
                          )}

                          {hasCaption && (
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">
                              {segments.map((seg, index) =>
                                seg.type === 'link' ? (
                                  <a
                                    key={`${msg.id}-seg-${index}`}
                                    href={seg.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn(
                                      'underline underline-offset-2 transition',
                                      mine
                                        ? 'font-semibold text-ink decoration-ink/50 hover:opacity-80'
                                        : 'font-medium text-mint decoration-mint/50 hover:text-emerald-300'
                                    )}
                                  >
                                    {seg.display}
                                  </a>
                                ) : (
                                  <React.Fragment key={`${msg.id}-seg-${index}`}>
                                    {seg.value}
                                  </React.Fragment>
                                )
                              )}
                            </p>
                          )}

                          {links.length > 0 && (
                            <div className="space-y-1.5 pt-0.5">
                              {links.map((link) => (
                                <a
                                  key={`${msg.id}-${link.url}`}
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={cn(
                                    'flex min-w-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition',
                                    mine
                                      ? 'border-ink/20 bg-ink/10 text-ink hover:bg-ink/15'
                                      : 'border-line bg-ink/60 text-foreground hover:border-mint/40 hover:text-mint'
                                  )}
                                >
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <ExternalLink size={12} className="shrink-0" />
                                    <span className="truncate font-semibold">
                                      {link.hostname}
                                    </span>
                                    {link.pathname && (
                                      <span
                                        className={cn(
                                          'truncate text-[11px]',
                                          mine ? 'text-ink/75' : 'text-muted'
                                        )}
                                      >
                                        {link.pathname}
                                      </span>
                                    )}
                                  </span>
                                </a>
                              ))}
                            </div>
                          )}

                          <p
                            className={cn(
                              'text-[10px]',
                              mine
                                ? 'text-right text-ink/70'
                                : 'text-muted'
                            )}
                          >
                            {formatRelativeDate(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Attachment / Link Composer Previews */}
              {(pendingAttachment || uploadingAttachment || linkInputOpen) && (
                <div className="shrink-0 space-y-2 border-t border-line bg-panel/95 px-3 py-2.5 sm:px-4">
                  {(pendingAttachment || uploadingAttachment) && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-ink/70 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {pendingAttachment ? (
                          <Image
                            src={pendingAttachment.previewUrl}
                            alt={pendingAttachment.name}
                            width={40}
                            height={40}
                            unoptimized
                            className="h-10 w-10 shrink-0 rounded-lg border border-line object-cover"
                          />
                        ) : (
                          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-elevated text-mint">
                            <ImagePlus size={16} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">
                            {uploadingAttachment
                              ? 'Uploading image…'
                              : pendingAttachment?.name}
                          </p>
                          <p className="text-[11px] text-muted">
                            {uploadingAttachment
                              ? 'Checking image & uploading privately'
                              : 'Ready to send in this chat'}
                          </p>
                        </div>
                      </div>

                      {pendingAttachment && !uploadingAttachment && (
                        <button
                          type="button"
                          onClick={clearPendingAttachment}
                          aria-label="Remove image attachment"
                          className="rounded-lg p-1 text-muted hover:bg-white/5 hover:text-foreground"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  )}

                  {linkInputOpen && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="url"
                        value={linkUrlInput}
                        onChange={(e) => setLinkUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            insertValidatedLink();
                          }
                        }}
                        placeholder="https://github.com/... or https://pump.fun/..."
                        aria-label="Link URL input"
                        className="min-w-0 flex-1 rounded-xl border border-line bg-ink px-3 py-1.5 text-base text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none sm:text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={insertValidatedLink}
                      >
                        Add link
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setLinkInputOpen(false);
                          setLinkUrlInput('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={sendMessage}
                className="flex shrink-0 items-end gap-1.5 border-t border-line bg-panel p-2.5 sm:gap-2 sm:p-4"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  aria-label="Upload image file"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Attach image"
                  disabled={isBlocked || uploadingAttachment}
                  className="h-[42px] shrink-0 px-2.5 text-muted hover:text-mint"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={18} />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Insert link"
                  disabled={isBlocked}
                  className={cn(
                    'h-[42px] shrink-0 px-2.5',
                    linkInputOpen
                      ? 'bg-mint/10 text-mint'
                      : 'text-muted hover:text-mint'
                  )}
                  onClick={() => setLinkInputOpen((open) => !open)}
                >
                  <Link2 size={18} />
                </Button>
                <textarea
                  rows={1}
                  aria-label="Message input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onPaste={handleComposerPaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  disabled={isBlocked}
                  placeholder={
                    isBlocked
                      ? 'Blocked — unblock to message'
                      : 'Write a message or paste a link/image…'
                  }
                  className="min-w-0 min-h-[42px] max-h-32 flex-1 resize-none rounded-xl border border-line bg-ink/80 px-3 py-2.5 text-base text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none disabled:opacity-50 sm:px-3.5 sm:text-sm"
                />
                <Button
                  type="submit"
                  aria-label="Send message"
                  className="h-[42px] shrink-0 px-3 sm:px-4"
                  loading={sending}
                  disabled={
                    isBlocked ||
                    uploadingAttachment ||
                    (!draft.trim() && !pendingAttachment)
                  }
                >
                  <Send size={15} />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 min-w-0 items-center justify-center p-6 sm:p-8">
              <EmptyState
                icon={MessageSquare}
                title="Select a user to view messages"
                description="Choose a conversation from the list on the left—or start a new 1:1 chat with any developer or Pump.fun creator."
                action={
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setNewChatOpen(true)}
                  >
                    <SquarePen size={14} />
                    Start a new chat
                  </Button>
                }
              />
            </div>
          )}
        </section>
      </div>

      {/* New Chat Picker Modal */}
      <Dialog
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Start a Conversation"
        description="Select any active developer, creator, or community member to message."
      >
        <div className="space-y-4">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              placeholder="Filter members by name or @username…"
              className="w-full rounded-xl border border-line bg-ink py-2.5 pl-9 pr-3 text-base text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-line/60 rounded-xl border border-line bg-ink/50">
            {filteredDiscoverUsers.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">
                No matching members found.
              </p>
            ) : (
              filteredDiscoverUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  disabled={startingUserId === u.id}
                  onClick={() => startChatWithUser(u.id)}
                  className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden px-3.5 py-3 text-left transition hover:bg-white/[0.04] disabled:opacity-60 sm:px-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <UserAvatar user={u} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-sm font-medium text-foreground">
                        <span className="truncate">
                          {u.display_name ?? u.username ?? 'Member'}
                        </span>
                        {u.is_verified && (
                          <CheckCircle2
                            size={12}
                            className="shrink-0 text-mint"
                          />
                        )}
                      </p>
                      <p className="truncate text-[11px] text-muted">
                        {u.username ? `@${u.username} · ` : ''}
                        {u.primary_role}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-mint">
                    {startingUserId === u.id ? 'Opening…' : 'Message →'}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={blockDialogOpen}
        onClose={() => setBlockDialogOpen(false)}
        onConfirm={toggleBlock}
        title="Block this user?"
        description="Blocked users cannot send you direct messages until you unblock them."
        confirmLabel="Block User"
      />

      <Dialog
        open={Boolean(lightboxImage)}
        onClose={() => setLightboxImage(null)}
        title="Shared Image"
        description={lightboxImage?.caption}
      >
        {lightboxImage && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-line bg-ink p-2">
              <Image
                src={lightboxImage.url}
                alt={lightboxImage.caption ?? 'Shared image preview'}
                width={960}
                height={720}
                unoptimized
                className="mx-auto max-h-[65dvh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={lightboxImage.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-medium text-foreground hover:border-mint/50 hover:text-mint"
              >
                Open original
                <ExternalLink size={13} />
              </a>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLightboxImage(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
