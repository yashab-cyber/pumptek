'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Flag,
  Megaphone,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Tables } from '@/types/database';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  const [annSeverity, setAnnSeverity] = React.useState<'INFO' | 'WARNING' | 'RELEASE'>('INFO');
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

  async function publishAnnouncement(event: React.FormEvent) {
    event.preventDefault();
    setBusy('ann');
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
      if (res.ok) {
        setAnnouncements((prev) => [json.data, ...prev]);
        setAnnTitle('');
        setAnnBody('');
        toast({ title: 'Announcement published', tone: 'success' });
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reports' as const, label: `Reports (${reports.length})`, icon: Flag },
          { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
          { id: 'projects' as const, label: `Projects (${projects.length})`, icon: Sparkles },
          { id: 'disputes' as const, label: `Disputes (${disputes.length})`, icon: Shield },
          { id: 'announcements' as const, label: 'Announcements', icon: Megaphone },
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
        <div className="grid gap-6 lg:grid-cols-2">
          {isAdmin && (
            <form
              onSubmit={publishAnnouncement}
              className="rounded-2xl border border-line bg-panel p-6 space-y-4"
            >
              <h2 className="text-base font-semibold">
                Publish Platform Announcement
              </h2>
              <Input
                label="Title *"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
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
                required
              />
              <Button type="submit" loading={busy === 'ann'}>
                Publish Announcement
              </Button>
            </form>
          )}
          <div className="space-y-3">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-line bg-panel p-4"
              >
                <Badge tone="mint">{a.severity}</Badge>
                <p className="mt-2 font-semibold text-foreground">{a.title}</p>
                <p className="mt-1 text-xs text-muted">{a.body}</p>
              </div>
            ))}
          </div>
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
