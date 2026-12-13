'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Circle, Clock, Plus, Trash2 } from 'lucide-react';
import type { Tables } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export function ProjectMilestones({
  projectId,
  initialMilestones,
  isOwner,
}: {
  projectId: string;
  initialMilestones: Tables<'project_milestones'>[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [addedMilestones, setAddedMilestones] = React.useState<
    Tables<'project_milestones'>[]
  >([]);
  const [patchedMilestones, setPatchedMilestones] = React.useState<
    Record<string, Tables<'project_milestones'>>
  >({});
  const [removedIds, setRemovedIds] = React.useState<Record<string, true>>({});
  const milestones = React.useMemo(() => {
    const seen = new Set(initialMilestones.map((m) => m.id));
    return [
      ...initialMilestones,
      ...addedMilestones.filter((m) => !seen.has(m.id)),
    ]
      .filter((m) => !removedIds[m.id])
      .map((m) => patchedMilestones[m.id] ?? m);
  }, [initialMilestones, addedMilestones, patchedMilestones, removedIds]);
  const [title, setTitle] = React.useState('');
  const [targetDate, setTargetDate] = React.useState('');
  const [adding, setAdding] = React.useState(false);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          targetDate: targetDate || null,
          status: 'PLANNED',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Failed to add milestone',
          description: json.error,
          tone: 'error',
        });
        return;
      }
      setAddedMilestones((prev) => [...prev, json.data]);
      setTitle('');
      setTargetDate('');
      toast({ title: 'Milestone added', tone: 'success' });
      router.refresh();
    } finally {
      setAdding(false);
    }
  }

  async function cycleStatus(m: Tables<'project_milestones'>) {
    if (!isOwner) return;
    const nextStatus =
      m.status === 'PLANNED'
        ? 'IN_PROGRESS'
        : m.status === 'IN_PROGRESS'
          ? 'COMPLETED'
          : 'PLANNED';

    const res = await fetch(`/api/projects/${projectId}/milestones`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestoneId: m.id, status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok) {
      setPatchedMilestones((prev) => ({
        ...prev,
        [m.id]: json.data as Tables<'project_milestones'>,
      }));
      router.refresh();
    }
  }

  async function deleteMilestone(id: string) {
    const res = await fetch(`/api/projects/${projectId}/milestones`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestoneId: id }),
    });
    if (res.ok) {
      setRemovedIds((prev) => ({ ...prev, [id]: true }));
      toast({ title: 'Milestone removed', tone: 'info' });
      router.refresh();
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground">Roadmap</h2>

      {milestones.length === 0 ? (
        <p className="text-sm text-muted">
          No roadmap milestones published yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {milestones.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-ink/50 px-4 py-3"
            >
              <button
                type="button"
                disabled={!isOwner}
                onClick={() => cycleStatus(m)}
                className="flex items-center gap-3 text-left disabled:cursor-default"
                title={isOwner ? 'Click to update status' : undefined}
              >
                {m.status === 'COMPLETED' ? (
                  <CheckCircle2 size={18} className="shrink-0 text-mint" />
                ) : m.status === 'IN_PROGRESS' ? (
                  <Clock size={18} className="shrink-0 text-indigoAccent" />
                ) : (
                  <Circle size={18} className="shrink-0 text-muted" />
                )}
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {m.title}
                  </p>
                  <p className="text-xs text-muted">
                    {m.status.replace('_', ' ')}
                    {m.target_date ? ` · Target ${m.target_date}` : ''}
                  </p>
                </div>
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => deleteMilestone(m.id)}
                  aria-label="Remove milestone"
                  className="text-muted hover:text-rose-400"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {isOwner && (
        <form
          onSubmit={handleAdd}
          className="grid gap-3 rounded-xl border border-dashed border-line p-4 sm:grid-cols-[1fr_160px_auto] sm:items-end"
        >
          <Input
            label="Add Roadmap Milestone"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Public SDK beta release"
            required
          />
          <Input
            label="Target Date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
          />
          <Button type="submit" size="md" loading={adding}>
            <Plus size={14} />
            Add
          </Button>
        </form>
      )}
    </section>
  );
}
