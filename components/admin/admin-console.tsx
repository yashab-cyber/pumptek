'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive,
  CheckCircle2,
  Flag,
  Megaphone,
  Pencil,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { Tables } from '@/types/database';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function AdminConsole({
  isAdmin,
  reports: initialReports,
  users: initialUsers,
  projects: initialProjects,
  disputes,
  announcements: initialAnnouncements,
  auditLogs,
}: {
  isAdmin: boolean;
  reports: Array<
    Tables<'reports'> & {
      reporter: { username: string | null; display_name: string | null } | null;
    }
  >;
  users: Tables<'users'>[];
  projects: Array<{
    id: string;
    name: string;
    slug: string;
    is_featured: boolean;
    moderation_status: string;
    votes_count: number;
  }>;
  disputes: Array<{
    id: string;
    title: string;
    status: string;
    updated_at: string;
  }>;
  announcements: Tables<'platform_announcements'>[];
  auditLogs: Tables<'audit_logs'>[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<
    'reports' | 'users' | 'projects' | 'disputes' | 'announcements' | 'audit'
  >('reports');
  const [reports, setReports] = React.useState(initialReports);
  const [users, setUsers] = React.useState(initialUsers);
  const [projects, setProjects] = React.useState(initialProjects);
  const [announcements, setAnnouncements] =
    React.useState(initialAnnouncements);

  const [annTitle, setAnnTitle] = React.useState('');
  const [annBody, setAnnBody] = React.useState('');
  const [annSeverity, setAnnSeverity] = React.useState<
    'INFO' | 'WARNING' | 'RELEASE'
  >('INFO');
  const [annError, setAnnError] = React.useState<string | null>(null);
  const [editingAnn, setEditingAnn] =
    React.useState<Tables<'platform_announcements'> | null>(null);
  const [editTitle, setEditTitle] = React.useState('');
  const [editBody, setEditBody] = React.useState('');
  const [editSeverity, setEditSeverity] = React.useState<
    'INFO' | 'WARNING' | 'RELEASE'
  >('INFO');
  const [editActive, setEditActive] = React.useState(true);
  const [deletingAnn, setDeletingAnn] =
    React.useState<Tables<'platform_announcements'> | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  async function resolveReport(
    reportId: string,
    status: 'RESOLVED' | 'DISMISSED'
  ) {
    setBusy(reportId);
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId,
          status,
          resolutionNote: `Marked ${status} by moderation team`,
        }),
      });
      if (res.ok) {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status } : r))
        );
        toast({ title: `Report ${status.toLowerCase()}`, tone: 'success' });
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  async function toggleUserSuspend(u: Tables<'users'>) {
    setBusy(u.id);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: u.id,
          isSuspended: !u.is_suspended,
          reason: u.is_suspended ? 'Account unsuspended' : 'Suspended by admin',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Update failed', description: json.error, tone: 'error' });
        return;
      }
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? json.data : item))
      );
      toast({
        title: json.data.is_suspended ? 'User suspended' : 'User restored',
        tone: 'info',
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function toggleUserVerify(u: Tables<'users'>) {
    setBusy(`ver:${u.id}`);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: u.id,
          isVerified: !u.is_verified,
          reason: 'Verification status updated by admin',
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setUsers((prev) =>
          prev.map((item) => (item.id === u.id ? json.data : item))
        );
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  async function toggleProjectFeatured(proj: (typeof projects)[number]) {
    setBusy(`feat:${proj.id}`);
    try {
      const res = await fetch('/api/admin/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: proj.id,
          isFeatured: !proj.is_featured,
          reason: 'Featured curation toggle',
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === proj.id ? { ...p, is_featured: json.data.is_featured } : p
          )
        );
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  function extractApiError(
    json: { error?: string; issues?: { fieldErrors?: Record<string, string[] | undefined> } },
    fallback: string
  ) {
    const fieldMsg = json.issues?.fieldErrors
      ? Object.values(json.issues.fieldErrors).flat().find(Boolean)
      : undefined;
    return fieldMsg ?? json.error ?? fallback;
  }

  async function publishAnnouncement(event: React.FormEvent) {
    event.preventDefault();
    setBusy('ann');
    setAnnError(null);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: annTitle.trim(),
          body: annBody.trim(),
          severity: annSeverity,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = extractApiError(json, 'Could not publish announcement.');
        setAnnError(msg);
        toast({
          title: 'Failed to publish announcement',
          description: msg,
          tone: 'error',
        });
        return;
      }

      const published = json.data as Tables<'platform_announcements'>;
      const nowIso = new Date().toISOString();
      setAnnouncements((prev) => [
        published,
        ...prev.map((item) =>
          item.is_active
            ? { ...item, is_active: false, ends_at: item.ends_at ?? nowIso }
            : item
        ),
      ]);
      setAnnTitle('');
      setAnnBody('');
      toast({
        title: 'Announcement published & sent to users',
        description:
          'Set as the live homepage banner; previous announcements moved to logs.',
        tone: 'success',
      });
      router.refresh();
    } catch {
      setAnnError('Network error publishing announcement.');
    } finally {
      setBusy(null);
    }
  }

  function openEditAnnouncement(a: Tables<'platform_announcements'>) {
    setEditingAnn(a);
    setEditTitle(a.title);
    setEditBody(a.body);
    setEditSeverity(
      (a.severity as 'INFO' | 'WARNING' | 'RELEASE') ?? 'INFO'
    );
    setEditActive(a.is_active);
  }

  async function saveAnnouncementEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingAnn) return;
    setBusy(`ann-edit:${editingAnn.id}`);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingAnn.id,
          title: editTitle.trim(),
          body: editBody.trim(),
          severity: editSeverity,
          isActive: editActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Failed to update announcement',
          description: extractApiError(json, 'Could not save announcement.'),
          tone: 'error',
        });
        return;
      }

      const updated = json.data as Tables<'platform_announcements'>;
      const nowIso = new Date().toISOString();
      setAnnouncements((prev) =>
        prev.map((item) => {
          if (item.id === updated.id) return updated;
          if (updated.is_active && item.is_active) {
            return { ...item, is_active: false, ends_at: item.ends_at ?? nowIso };
          }
          return item;
        })
      );
      setEditingAnn(null);
      toast({ title: 'Announcement updated', tone: 'success' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function setAnnouncementActiveState(
    a: Tables<'platform_announcements'>,
    nextActive: boolean
  ) {
    setBusy(`ann-toggle:${a.id}`);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: a.id, isActive: nextActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Failed to update status',
          description: extractApiError(json, 'Could not change status.'),
          tone: 'error',
        });
        return;
      }

      const updated = json.data as Tables<'platform_announcements'>;
      const nowIso = new Date().toISOString();
      setAnnouncements((prev) =>
        prev.map((item) => {
          if (item.id === updated.id) return updated;
          if (updated.is_active && item.is_active) {
            return { ...item, is_active: false, ends_at: item.ends_at ?? nowIso };
          }
          return item;
        })
      );
      toast({
        title: updated.is_active
          ? 'Announcement restored to live banner'
          : 'Announcement moved to logs',
        tone: 'info',
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function confirmDeleteAnnouncement() {
    if (!deletingAnn) return;
    setBusy(`ann-del:${deletingAnn.id}`);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deletingAnn.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Failed to delete announcement',
          description: extractApiError(json, 'Could not delete announcement.'),
          tone: 'error',
        });
        return;
      }

      setAnnouncements((prev) =>
        prev.filter((item) => item.id !== deletingAnn.id)
      );
      setDeletingAnn(null);
      toast({ title: 'Announcement deleted', tone: 'info' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const activeAnnouncement = announcements.find((a) => a.is_active) ?? null;
  const archivedAnnouncements = announcements.filter(
    (a) => a.id !== activeAnnouncement?.id
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reports' as const, label: `Reports (${reports.length})`, icon: Flag },
          { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
          { id: 'projects' as const, label: `Projects (${projects.length})`, icon: Sparkles },
          { id: 'disputes' as const, label: `Disputes (${disputes.length})`, icon: Shield },
          {
            id: 'announcements' as const,
            label: `Announcements (${announcements.length})`,
            icon: Megaphone,
          },
          ...(isAdmin
            ? [{ id: 'audit' as const, label: `Audit Logs (${auditLogs.length})`, icon: CheckCircle2 }]
            : []),
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === id
                ? 'bg-mint text-ink'
                : 'border border-line bg-panel text-muted hover:text-foreground'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="text-sm text-muted">No reports submitted yet.</p>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-panel p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={rep.status === 'OPEN' ? 'amber' : 'mint'}>
                      {rep.status}
                    </Badge>
                    <Badge tone="default">{rep.target_type}</Badge>
                    <span className="text-xs text-muted">
                      {formatRelativeDate(rep.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-foreground">
                    {rep.reason}
                  </p>
                  {rep.details && (
                    <p className="mt-1 text-xs text-muted">{rep.details}</p>
                  )}
                </div>

                {rep.status === 'OPEN' && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={busy === rep.id}
                      onClick={() => resolveReport(rep.id, 'RESOLVED')}
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      loading={busy === rep.id}
                      onClick={() => resolveReport(rep.id, 'DISMISSED')}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-5 py-4 last:border-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    {u.display_name ?? u.username ?? u.id.slice(0, 8)}
                  </span>
                  <Badge tone="default">{u.primary_role}</Badge>
                  {u.is_verified && <Badge tone="mint">Verified</Badge>}
                  {u.is_suspended && <Badge tone="rose">Suspended</Badge>}
                </div>
                <p className="text-xs text-muted">
                  @{u.username ?? 'unassigned'}
                </p>
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    loading={busy === `ver:${u.id}`}
                    onClick={() => toggleUserVerify(u)}
                  >
                    {u.is_verified ? 'Unverify' : 'Verify'}
                  </Button>
                  <Button
                    variant={u.is_suspended ? 'secondary' : 'danger'}
                    size="sm"
                    loading={busy === u.id}
                    onClick={() => toggleUserSuspend(u)}
                  >
                    {u.is_suspended ? 'Restore' : 'Suspend'}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'projects' && (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-5 py-4 last:border-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{p.name}</span>
                  <Badge tone="default">{p.moderation_status}</Badge>
                  {p.is_featured && <Badge tone="mint">Featured</Badge>}
                </div>
                <p className="text-xs text-muted">{p.votes_count} votes</p>
              </div>
              <Button
                variant={p.is_featured ? 'secondary' : 'outline'}
                size="sm"
                loading={busy === `feat:${p.id}`}
                onClick={() => toggleProjectFeatured(p)}
              >
                {p.is_featured ? 'Unfeature' : 'Feature Project'}
              </Button>
            </div>
          ))}
        </div>
      )}

      {tab === 'disputes' && (
        <div className="space-y-3">
          {disputes.length === 0 ? (
            <p className="text-sm text-muted">No disputed collaborations.</p>
          ) : (
            disputes.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-panel p-5"
              >
                <div>
                  <Badge tone="rose">{d.status}</Badge>
                  <p className="mt-2 font-semibold text-foreground">{d.title}</p>
                </div>
                <a
                  href={`/collaborations/${d.id}`}
                  className="text-xs font-semibold text-mint hover:underline"
                >
                  Inspect workspace →
                </a>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          {isAdmin && (
            <form
              onSubmit={publishAnnouncement}
              className="self-start rounded-2xl border border-line bg-panel p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold">
                  Publish Platform Announcement
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Publishing sets this as the single live banner, moves any
                  prior active announcement into Announcement Logs, and notifies
                  every active user.
                </p>
              </div>
              {annError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {annError}
                </div>
              )}
              <Input
                label="Title *"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="e.g. PumpTek v2 Release"
                hint="2–120 characters."
                required
              />
              <Select
                label="Severity"
                value={annSeverity}
                onChange={(e) =>
                  setAnnSeverity(e.target.value as typeof annSeverity)
                }
              >
                <option value="INFO">Info</option>
                <option value="RELEASE">Release</option>
                <option value="WARNING">Warning</option>
              </Select>
              <Textarea
                label="Message *"
                rows={3}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Share release notes, maintenance alerts, or community updates."
                hint="3–1000 characters."
                required
              />
              <Button type="submit" loading={busy === 'ann'}>
                Publish & Notify Users
              </Button>
            </form>
          )}

          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-mint">
                Current Live Announcement
              </h2>
              {!activeAnnouncement ? (
                <div className="rounded-2xl border border-line bg-panel p-5 text-xs text-muted">
                  No live announcement banner is currently active. Publish a new
                  announcement or re-activate one from Announcement Logs.
                </div>
              ) : (
                <div className="rounded-2xl border border-mint/40 bg-mint/5 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="mint">Live Banner</Badge>
                      <Badge
                        tone={
                          activeAnnouncement.severity === 'WARNING'
                            ? 'amber'
                            : activeAnnouncement.severity === 'RELEASE'
                              ? 'indigo'
                              : 'default'
                        }
                      >
                        {activeAnnouncement.severity}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-muted">
                      {formatRelativeDate(activeAnnouncement.created_at)}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">
                      {activeAnnouncement.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-300">
                      {activeAnnouncement.body}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditAnnouncement(activeAnnouncement)}
                      >
                        <Pencil size={13} />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy === `ann-toggle:${activeAnnouncement.id}`}
                        onClick={() =>
                          setAnnouncementActiveState(activeAnnouncement, false)
                        }
                      >
                        <Archive size={13} />
                        Move to Logs
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setDeletingAnn(activeAnnouncement)}
                      >
                        <Trash2 size={13} />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Announcement Logs ({archivedAnnouncements.length})
              </h2>
              {archivedAnnouncements.length === 0 ? (
                <div className="rounded-2xl border border-line bg-panel p-5 text-xs text-muted">
                  Previous announcements will appear here once superseded or
                  archived.
                </div>
              ) : (
                <div className="space-y-3">
                  {archivedAnnouncements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-line bg-panel p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="default">Archived Log</Badge>
                          <Badge
                            tone={
                              a.severity === 'WARNING'
                                ? 'amber'
                                : a.severity === 'RELEASE'
                                  ? 'indigo'
                                  : 'default'
                            }
                          >
                            {a.severity}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-muted">
                          {formatRelativeDate(a.ends_at ?? a.created_at)}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {a.title}
                        </p>
                        <p className="mt-1 text-xs text-muted">{a.body}</p>
                      </div>
                      {isAdmin && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditAnnouncement(a)}
                          >
                            <Pencil size={13} />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busy === `ann-toggle:${a.id}`}
                            onClick={() => setAnnouncementActiveState(a, true)}
                          >
                            <RotateCcw size={13} />
                            Make Live
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setDeletingAnn(a)}
                          >
                            <Trash2 size={13} />
                            Delete
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <Dialog
            open={Boolean(editingAnn)}
            onClose={() => setEditingAnn(null)}
            title="Edit Announcement"
            description="Update the announcement copy, severity, or live banner state."
          >
            <form onSubmit={saveAnnouncementEdit} className="space-y-4">
              <Input
                label="Title *"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
              <Select
                label="Severity"
                value={editSeverity}
                onChange={(e) =>
                  setEditSeverity(e.target.value as typeof editSeverity)
                }
              >
                <option value="INFO">Info</option>
                <option value="RELEASE">Release</option>
                <option value="WARNING">Warning</option>
              </Select>
              <Textarea
                label="Message *"
                rows={4}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                required
              />
              <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="rounded border-line bg-ink text-mint focus:ring-mint"
                />
                Show as current live homepage banner (archives any other live
                announcement)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingAnn(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={busy === `ann-edit:${editingAnn?.id ?? ''}`}
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </Dialog>

          <ConfirmDialog
            open={Boolean(deletingAnn)}
            onClose={() => setDeletingAnn(null)}
            onConfirm={confirmDeleteAnnouncement}
            title="Delete announcement?"
            description={`Permanently remove "${deletingAnn?.title ?? ''}" from PumpTek banners and announcement logs.`}
            confirmLabel="Delete Announcement"
            loading={busy === `ann-del:${deletingAnn?.id ?? ''}`}
          />
        </div>
      )}

      {tab === 'audit' && isAdmin && (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-muted">No audit logs recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="border-b border-line/60 px-5 py-3.5 text-xs last:border-0"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-mint">
                    {log.action} · {log.entity_type}:{log.entity_id}
                  </span>
                  <span className="text-muted">
                    {formatRelativeDate(log.created_at)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
