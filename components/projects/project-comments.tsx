'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { MessageSquare, Send } from 'lucide-react';
import { formatRelativeDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export type CommentItem = {
  id: string;
  body: string;
  parent_id: string | null;
  created_at: string;
  author_id: string;
  author: {
    id: string;
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
    primary_role: string;
    is_verified: boolean;
  } | null;
};

export function ProjectComments({
  targetType,
  targetId,
  initialComments,
  isAuthenticated,
}: {
  targetType: 'project' | 'discussion' | 'launch';
  targetId: string;
  initialComments: CommentItem[];
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [optimisticComments, setOptimisticComments] = React.useState<
    CommentItem[]
  >([]);
  const comments = React.useMemo(() => {
    const seen = new Set(initialComments.map((c) => c.id));
    return [
      ...initialComments,
      ...optimisticComments.filter((c) => !seen.has(c.id)),
    ];
  }, [initialComments, optimisticComments]);
  const [body, setBody] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetId,
          body: body.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to post comment.');
        return;
      }
      setOptimisticComments((prev) => [...prev, json.data as CommentItem]);
      setBody('');
      toast({ title: 'Comment posted', tone: 'success' });
      router.refresh();
    } catch {
      setErrorMsg('Network error posting comment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <MessageSquare size={18} className="text-mint" />
          Discussion ({comments.length})
        </h2>
      </div>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          {errorMsg && (
            <p className="text-xs text-rose-400" role="alert">
              {errorMsg}
            </p>
          )}
          <Textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ask a technical question, share feedback, or discuss collaboration ideas…"
            required
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={submitting}>
              <Send size={14} />
              Post Comment
            </Button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-line bg-ink/50 p-4 text-sm text-muted">
          <Link href="/login" className="font-semibold text-mint hover:underline">
            Sign in
          </Link>{' '}
          to join the technical discussion.
        </div>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-muted">
          No comments yet. Start the conversation!
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const authorName =
              comment.author?.display_name ??
              comment.author?.username ??
              'Member';
            return (
              <div
                key={comment.id}
                className="rounded-xl border border-line bg-ink/50 p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <div className="flex items-center gap-2">
                    {comment.author?.username ? (
                      <Link
                        href={`/u/${comment.author.username}` as Route}
                        className="font-semibold text-foreground hover:text-mint"
                      >
                        {authorName}
                      </Link>
                    ) : (
                      <span className="font-semibold text-foreground">
                        {authorName}
                      </span>
                    )}
                    <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px]">
                      {comment.author?.primary_role ?? 'MEMBER'}
                    </span>
                  </div>
                  <span>{formatRelativeDate(comment.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-200">
                  {comment.body}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
