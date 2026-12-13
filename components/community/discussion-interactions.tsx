'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Flame, Flag, Heart, Rocket, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

type PollOption = { id: string; label: string };

const REACTION_BUTTONS = [
  { emoji: 'THUMBS_UP' as const, label: 'Helpful', icon: ThumbsUp },
  { emoji: 'ROCKET' as const, label: 'Ship', icon: Rocket },
  { emoji: 'FIRE' as const, label: 'Fire', icon: Flame },
  { emoji: 'HEART' as const, label: 'Love', icon: Heart },
];

export function DiscussionInteractions({
  discussionId,
  isAuthenticated,
  isPoll,
  pollOptions,
  pollCounts,
  userPollChoice,
  reactionCounts,
  userReactions,
  initialBookmarked,
}: {
  discussionId: string;
  isAuthenticated: boolean;
  isPoll: boolean;
  pollOptions: PollOption[];
  pollCounts: Record<string, number>;
  userPollChoice: string | null;
  reactionCounts: Record<string, number>;
  userReactions: string[];
  initialBookmarked: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [choice, setChoice] = React.useState<string | null>(userPollChoice);
  const [counts, setCounts] = React.useState(pollCounts);
  const [rxCounts, setRxCounts] = React.useState(reactionCounts);
  const [myRx, setMyRx] = React.useState<string[]>(userReactions);
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [details, setDetails] = React.useState('');

  const totalPollVotes = Object.values(counts).reduce((a, b) => a + b, 0);

  async function votePoll(optionId: string) {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (choice) return;
    setBusy(optionId);
    try {
      const res = await fetch(`/api/discussions/${discussionId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Vote not counted', description: json.error, tone: 'error' });
        return;
      }
      setChoice(optionId);
      setCounts((prev) => ({ ...prev, [optionId]: (prev[optionId] ?? 0) + 1 }));
      toast({ title: 'Vote recorded', tone: 'success' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function toggleReaction(emoji: 'THUMBS_UP' | 'ROCKET' | 'FIRE' | 'HEART') {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    setBusy(emoji);
    try {
      const res = await fetch('/api/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'DISCUSSION',
          targetId: discussionId,
          emoji,
        }),
      });
      const json = await res.json();
      if (!res.ok) return;
      const active = Boolean(json.data.active);
      setMyRx((prev) =>
        active ? [...prev, emoji] : prev.filter((item) => item !== emoji)
      );
      setRxCounts((prev) => ({
        ...prev,
        [emoji]: Math.max(0, (prev[emoji] ?? 0) + (active ? 1 : -1)),
      }));
    } finally {
      setBusy(null);
    }
  }

  async function toggleBookmark() {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    const res = await fetch(`/api/discussions/${discussionId}/bookmark`, {
      method: 'POST',
    });
    const json = await res.json();
    if (res.ok) {
      setBookmarked(Boolean(json.data.bookmarked));
      toast({
        title: json.data.bookmarked ? 'Saved to bookmarks' : 'Removed bookmark',
        tone: 'info',
      });
    }
  }

  async function submitReport(event: React.FormEvent) {
    event.preventDefault();
    setBusy('report');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'DISCUSSION',
          targetId: discussionId,
          reason: reason.trim(),
          details: details.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Report failed', description: json.error, tone: 'error' });
        return;
      }
      toast({ title: 'Report submitted for moderation', tone: 'success' });
      setReportOpen(false);
      setReason('');
      setDetails('');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {isPoll && pollOptions.length > 0 && (
        <div className="rounded-2xl border border-line bg-ink/60 p-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-mint">
            Community Poll ({totalPollVotes} votes)
          </p>
          {pollOptions.map((opt) => {
            const count = counts[opt.id] ?? 0;
            const pct = totalPollVotes
              ? Math.round((count / totalPollVotes) * 100)
              : 0;
            const picked = choice === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(choice) || busy === opt.id}
                onClick={() => votePoll(opt.id)}
                className={`relative w-full overflow-hidden rounded-xl border px-4 py-2.5 text-left text-sm transition ${
                  picked
                    ? 'border-mint bg-mint/10'
                    : 'border-line bg-panel hover:border-mint/40'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-mint/10"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center justify-between">
                  <span className="font-medium text-foreground">
                    {opt.label}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {count} ({pct}%)
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {REACTION_BUTTONS.map(({ emoji, label, icon: Icon }) => {
          const active = myRx.includes(emoji);
          return (
            <Button
              key={emoji}
              variant={active ? 'primary' : 'outline'}
              size="sm"
              loading={busy === emoji}
              onClick={() => toggleReaction(emoji)}
            >
              <Icon size={13} />
              {label} ({rxCounts[emoji] ?? 0})
            </Button>
          );
        })}

        <Button
          variant={bookmarked ? 'secondary' : 'outline'}
          size="sm"
          onClick={toggleBookmark}
        >
          <Bookmark size={13} />
          {bookmarked ? 'Saved' : 'Save'}
        </Button>

        {isAuthenticated && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setReportOpen(true)}
          >
            <Flag size={13} />
            Report
          </Button>
        )}
      </div>

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report discussion"
      >
        <form onSubmit={submitReport} className="space-y-4">
          <Input
            label="Reason *"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Spam, scam links, or harassment"
            required
          />
          <Textarea
            label="Details"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busy === 'report'}>
              Submit Report
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
