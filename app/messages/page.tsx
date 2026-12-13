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

  const [myPartRes, blocksRes] = await Promise.all([
    supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', actor.authUser.id),
    supabase
      .from('user_blocks')
      .select('blocked_id')
      .eq('blocker_id', actor.authUser.id),
  ]);

  const convIds = (myPartRes.data ?? []).map((r) => r.conversation_id);
  const conversations = convIds.length
    ? (
        await supabase
          .from('conversations')
          .select(
            `
            id, last_message_at,
            participants:conversation_participants(
              user_id, last_read_at,
              user:users!conversation_participants_user_id_fkey(id, username, display_name, primary_role)
            )
          `
          )
          .in('id', convIds)
          .order('last_message_at', { ascending: false })
      ).data ?? []
    : [];

  const activeId =
    params.c && convIds.includes(params.c)
      ? params.c
      : conversations[0]?.id ?? null;

  const initialMessages = activeId
    ? (
        await supabase
          .from('messages')
          .select('id, conversation_id, sender_id, body, created_at')
          .eq('conversation_id', activeId)
          .is('deleted_at', null)
          .order('created_at', { ascending: true })
          .limit(200)
      ).data ?? []
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Direct Messaging
        </p>
        <h1 className="mt-1 text-3xl font-bold text-foreground">Messages</h1>
      </div>

      <MessagesClient
        currentUserId={actor.authUser.id}
        conversations={
          conversations as unknown as React.ComponentProps<
            typeof MessagesClient
          >['conversations']
        }
        initialActiveId={activeId}
        initialMessages={initialMessages}
        blockedUserIds={(blocksRes.data ?? []).map((b) => b.blocked_id)}
      />
    </div>
  );
}
