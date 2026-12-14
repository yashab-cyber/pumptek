import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { MessagesClient } from '@/components/messages/messages-client';

export const metadata: Metadata = {
  title: 'Messages',
};

export const dynamic = 'force-dynamic';

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/messages');
  }

  const params = await searchParams;
  const supabase = await createClient();

  const [myPartRes, blocksRes, usersRes] = await Promise.all([
    supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', actor.authUser.id),
    supabase
      .from('user_blocks')
      .select('blocked_id')
      .eq('blocker_id', actor.authUser.id),
    supabase
      .from('users')
      .select(
        'id, username, display_name, avatar_url, primary_role, is_verified'
      )
      .is('deleted_at', null)
      .eq('is_suspended', false)
      .neq('id', actor.authUser.id)
      .order('onboarding_completed', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const blockedUserIds = (blocksRes.data ?? []).map((b) => b.blocked_id);
  const convIds = (myPartRes.data ?? []).map((r) => r.conversation_id);

  const [convRes, latestMsgsRes] = convIds.length
    ? await Promise.all([
        supabase
          .from('conversations')
          .select(
            `
            id, last_message_at,
            participants:conversation_participants(
              user_id, last_read_at,
              user:users!conversation_participants_user_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
            )
          `
          )
          .in('id', convIds)
          .order('last_message_at', { ascending: false }),
        supabase
          .from('messages')
          .select(
            'id, conversation_id, sender_id, body, attachment_url, attachment_type, created_at'
          )
          .in('conversation_id', convIds)
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(Math.min(convIds.length * 4, 200)),
      ])
    : [{ data: [] }, { data: [] }];

  const latestByConversation = new Map<
    string,
    {
      id: string;
      sender_id: string;
      body: string;
      attachment_url: string | null;
      attachment_type: string | null;
      created_at: string;
    }
  >();
  for (const msg of latestMsgsRes.data ?? []) {
    if (!latestByConversation.has(msg.conversation_id)) {
      latestByConversation.set(msg.conversation_id, {
        id: msg.id,
        sender_id: msg.sender_id,
        body: msg.body,
        attachment_url: msg.attachment_url,
        attachment_type: msg.attachment_type,
        created_at: msg.created_at,
      });
    }
  }

  const conversations = (convRes.data ?? []).map((conv) => ({
    ...conv,
    last_message: latestByConversation.get(conv.id) ?? null,
  }));

  // Only pre-open a thread when explicitly navigated via ?c=<conversationId>
  const activeId =
    params.c && convIds.includes(params.c) ? params.c : null;

  const initialMessages = activeId
    ? (
        await supabase
          .from('messages')
          .select(
            'id, conversation_id, sender_id, body, attachment_url, attachment_type, created_at'
          )
          .eq('conversation_id', activeId)
          .is('deleted_at', null)
          .order('created_at', { ascending: true })
          .limit(200)
      ).data ?? []
    : [];

  if (activeId) {
    await supabase
      .from('conversation_participants')
      .update({ last_read_at: new Date().toISOString() })
      .eq('conversation_id', activeId)
      .eq('user_id', actor.authUser.id);
  }

  const discoverUsers = (usersRes.data ?? []).filter(
    (u) => !blockedUserIds.includes(u.id)
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-mint sm:block">
            Direct Messaging
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Messages
          </h1>
        </div>
      </div>

      <MessagesClient
        currentUserId={actor.authUser.id}
        initialConversations={
          conversations as unknown as React.ComponentProps<
            typeof MessagesClient
          >['initialConversations']
        }
        discoverUsers={discoverUsers}
        initialActiveId={activeId}
        initialMessages={initialMessages}
        blockedUserIds={blockedUserIds}
      />
    </div>
  );
}
