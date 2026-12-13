import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { DiscussionInteractions } from '@/components/community/discussion-interactions';
import {
  ProjectComments,
  type CommentItem,
} from '@/components/projects/project-comments';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: 'Discussion',
};

export const dynamic = 'force-dynamic';

export default async function DiscussionDetailPage({ params }: Props) {
  const { id } = await params;
  const { actor } = await getCurrentActor();
  const supabase = await createClient();

  const { data: discussion } = await supabase
    .from('discussions')
    .select(
      `
      *,
      author:users!discussions_author_id_fkey(id, username, display_name, primary_role, is_verified)
    `
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!discussion) notFound();

  const [commentsRes, pollVotesRes, reactionsRes, bookmarkRes] =
    await Promise.all([
      supabase
        .from('comments')
        .select(
          `
          id, body, parent_id, created_at, author_id,
          author:users!comments_author_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
        `
        )
        .eq('discussion_id', id)
        .is('deleted_at', null)
        .eq('moderation_status', 'APPROVED')
        .order('created_at', { ascending: true }),
      supabase
        .from('poll_votes')
        .select('option_id, user_id')
        .eq('discussion_id', id),
      supabase
        .from('reactions')
        .select('emoji, user_id')
        .eq('target_type', 'DISCUSSION')
        .eq('target_id', id),
      actor
        ? supabase
            .from('discussion_bookmarks')
            .select('discussion_id')
            .eq('discussion_id', id)
            .eq('user_id', actor.authUser.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const pollCounts: Record<string, number> = {};
  let userPollChoice: string | null = null;
  for (const vote of pollVotesRes.data ?? []) {
    pollCounts[vote.option_id] = (pollCounts[vote.option_id] ?? 0) + 1;
    if (actor && vote.user_id === actor.authUser.id) {
      userPollChoice = vote.option_id;
    }
  }

  const reactionCounts: Record<string, number> = {};
  const userReactions: string[] = [];
  for (const rx of reactionsRes.data ?? []) {
    reactionCounts[rx.emoji] = (reactionCounts[rx.emoji] ?? 0) + 1;
    if (actor && rx.user_id === actor.authUser.id) {
      userReactions.push(rx.emoji);
    }
  }

  const author = discussion.author as {
    username: string | null;
    display_name: string | null;
    primary_role: string;
  } | null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <Link
        href="/community"
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft size={15} />
        Back to community
      </Link>

      <article className="rounded-3xl border border-line bg-panel p-6 sm:p-9 space-y-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="indigo">{discussion.category}</Badge>
          <span className="text-xs text-muted">
            {formatRelativeDate(discussion.created_at)}
          </span>
        </div>

        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          {discussion.title}
        </h1>

        <p className="text-xs text-muted">
          Posted by{' '}
          {author?.username ? (
            <Link
              href={`/u/${author.username}` as Route}
              className="font-semibold text-mint hover:underline"
            >
              {author.display_name ?? author.username}
            </Link>
          ) : (
            <span className="font-semibold text-foreground">
              {author?.display_name ?? 'Member'}
            </span>
          )}{' '}
          · {author?.primary_role ?? 'COMMUNITY'}
        </p>

        <div className="border-t border-line/70 pt-5">
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-200">
            {discussion.body}
          </p>
        </div>

        <DiscussionInteractions
          discussionId={discussion.id}
          isAuthenticated={Boolean(actor)}
          isPoll={discussion.category === 'POLL'}
          pollOptions={
            (Array.isArray(discussion.poll_options)
              ? discussion.poll_options
              : []) as Array<{ id: string; label: string }>
          }
          pollCounts={pollCounts}
          userPollChoice={userPollChoice}
          reactionCounts={reactionCounts}
          userReactions={userReactions}
          initialBookmarked={Boolean(bookmarkRes.data)}
        />

        <div className="border-t border-line/70 pt-6">
          <ProjectComments
            targetType="discussion"
            targetId={discussion.id}
            initialComments={(commentsRes.data ?? []) as unknown as CommentItem[]}
            isAuthenticated={Boolean(actor)}
          />
        </div>
      </article>
    </div>
  );
}
