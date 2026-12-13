'use client';

import * as React from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { MessageSquarePlus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function CommunityComposer({
  isAuthenticated,
  isModeratorOrAdmin,
}: {
  isAuthenticated: boolean;
  isModeratorOrAdmin: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState('GENERAL');
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [pollOptions, setPollOptions] = React.useState(['', '']);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  function handleOpen() {
    if (!isAuthenticated) {
      router.push('/login?redirectTo=/community' as Route);
      return;
    }
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const cleanedOptions = pollOptions
        .map((o) => o.trim())
        .filter((o) => o.length > 0);

      const res = await fetch('/api/discussions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title: title.trim(),
          body: body.trim(),
          pollOptions: category === 'POLL' ? cleanedOptions : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to publish post.');
        return;
      }

      toast({ title: 'Discussion published', tone: 'success' });
      setOpen(false);
      setTitle('');
      setBody('');
      setPollOptions(['', '']);
      router.push(`/community/${json.data.id}` as Route);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button variant="primary" onClick={handleOpen}>
        <MessageSquarePlus size={16} />
        New Discussion
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Start a community discussion"
        description="Share technical insights, ask questions, discuss Pump.fun launches, or create a poll."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <p className="text-xs text-rose-400" role="alert">
              {errorMsg}
            </p>
          )}

          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="GENERAL">General</option>
            <option value="DEVELOPER">Developer Discussion</option>
            <option value="PUMP_FUN">Pump.fun Strategy</option>
            <option value="PROJECT">Project Feedback</option>
            <option value="QUESTION">Question</option>
            <option value="POLL">Community Poll</option>
            {isModeratorOrAdmin && (
              <option value="ANNOUNCEMENT">Announcement</option>
            )}
          </Select>

          <Input
            label="Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Clear topic title"
            required
          />

          <Textarea
            label="Details *"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Provide context, technical details, or questions..."
            required
          />

          {category === 'POLL' && (
            <div className="space-y-2 rounded-xl border border-line bg-ink/50 p-3">
              <p className="text-xs font-medium text-muted">
                Poll Options (2–6)
              </p>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={opt}
                    onChange={(e) =>
                      setPollOptions((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item))
                      )
                    }
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 rounded-lg border border-line bg-ink px-3 py-1.5 text-sm text-foreground"
                    required
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPollOptions((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-muted hover:text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 6 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs text-mint hover:underline"
                >
                  <Plus size={12} />
                  Add option
                </button>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Publish
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
