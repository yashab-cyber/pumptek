'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import {
  ArrowUp,
  Bell,
  Bookmark,
  CheckCircle2,
  Edit3,
  Flag,
  Handshake,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function ProjectActions({
  projectId,
  projectSlug,
  projectName,
  ownerId,
  hasGithubUrl,
  githubVerified,
  visibility,
  isAuthenticated,
  isOwner,
  initialVoted,
  initialBookmarked,
  initialFollowing,
  initialVotesCount,
  initialFollowersCount,
}: {
  projectId: string;
  projectSlug: string;
  projectName: string;
  ownerId: string;
  hasGithubUrl: boolean;
  githubVerified: boolean;
  visibility: string;
  isAuthenticated: boolean;
  isOwner: boolean;
  initialVoted: boolean;
  initialBookmarked: boolean;
  initialFollowing: boolean;
  initialVotesCount: number;
  initialFollowersCount: number;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [voted, setVoted] = React.useState(initialVoted);
  const [votesCount, setVotesCount] = React.useState(initialVotesCount);
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [following, setFollowing] = React.useState(initialFollowing);
  const [followersCount, setFollowersCount] = React.useState(
    initialFollowersCount
  );
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState('');
  const [reportDetails, setReportDetails] = React.useState('');

  async function requireAuthOrToggle(
    action: 'vote' | 'bookmark' | 'follow'
  ) {
    if (!isAuthenticated) {
      router.push(`/login?redirectTo=/projects/${projectSlug}` as Route);
      return;
    }

    setBusyAction(action);
    try {
      const res = await fetch(`/api/projects/${projectId}/${action}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Action failed',
          description: json.error ?? 'Could not update state.',
          tone: 'error',
        });
        return;
      }

      if (action === 'vote') {
        const next = Boolean(json.data.voted);
        setVoted(next);
        setVotesCount((c) => Math.max(0, c + (next ? 1 : -1)));
      } else if (action === 'bookmark') {
        const next = Boolean(json.data.bookmarked);
        setBookmarked(next);
        toast({
          title: next ? 'Bookmarked project' : 'Removed bookmark',
          tone: 'info',
        });
      } else {
        const next = Boolean(json.data.following);
        setFollowing(next);
        setFollowersCount((c) => Math.max(0, c + (next ? 1 : -1)));
        toast({
          title: next ? 'Following project' : 'Unfollowed project',
          tone: 'info',
        });
      }
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleVisibility() {
    const nextVisibility = visibility === 'PUBLIC' ? 'DRAFT' : 'PUBLIC';
    setBusyAction('visibility');
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Failed to update visibility',
          description: json.error,
          tone: 'error',
        });
        return;
      }
      toast({
        title:
          nextVisibility === 'PUBLIC'
            ? 'Project published'
            : 'Project moved to draft',
        tone: 'success',
      });
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleVerifyGithub() {
    setBusyAction('verify-github');
    try {
      const res = await fetch(`/api/projects/${projectId}/verify-github`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'GitHub verification check',
          description: json.error ?? 'Verification did not succeed.',
          tone: 'error',
        });
        return;
      }
      toast({
        title: 'Repository verified',
        description: `Verified ownership of ${json.data.repository}.`,
        tone: 'success',
      });
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setBusyAction('delete');
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Delete failed',
          description: json.error ?? 'Could not delete project.',
          tone: 'error',
        });
        return;
      }
      toast({
        title: 'Project archived',
        description: `"${projectName}" has been removed from public discovery.`,
        tone: 'success',
      });
      setDeleteOpen(false);
      router.push('/projects');
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSubmitReport(event: React.FormEvent) {
    event.preventDefault();
    if (!reportReason.trim()) return;
    setBusyAction('report');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'PROJECT',
          targetId: projectId,
          reason: reportReason.trim(),
          details: reportDetails.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: 'Report failed',
          description: json.error ?? 'Could not submit report.',
          tone: 'error',
        });
        return;
      }
      toast({
        title: 'Report submitted',
        description: 'Moderators will review this report.',
        tone: 'success',
      });
      setReportOpen(false);
      setReportReason('');
      setReportDetails('');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant={voted ? 'primary' : 'outline'}
          size="sm"
          loading={busyAction === 'vote'}
          onClick={() => requireAuthOrToggle('vote')}
        >
          <ArrowUp size={15} />
          Support ({votesCount})
        </Button>

        <Button
          variant={following ? 'secondary' : 'outline'}
          size="sm"
          loading={busyAction === 'follow'}
          onClick={() => requireAuthOrToggle('follow')}
        >
          <Bell size={14} />
          {following ? 'Following' : 'Follow'} ({followersCount})
        </Button>

        <Button
          variant={bookmarked ? 'secondary' : 'outline'}
          size="sm"
          loading={busyAction === 'bookmark'}
          onClick={() => requireAuthOrToggle('bookmark')}
        >
          <Bookmark size={14} />
          {bookmarked ? 'Saved' : 'Save'}
        </Button>

        {!isOwner && (
          <Link
            href={
              (isAuthenticated
                ? `/collaborations/new?projectId=${projectId}&recipientId=${ownerId}`
                : `/login?redirectTo=/collaborations/new?projectId=${projectId}`) as Route
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-mint px-3 text-xs font-semibold text-ink transition hover:bg-emerald-300"
          >
            <Handshake size={14} />
            Propose Collaboration
          </Link>
        )}

        {isOwner && (
          <>
            <Link
              href={`/projects/${projectSlug}/edit` as Route}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-xs font-medium text-foreground hover:border-mint/50"
            >
              <Edit3 size={14} />
              Edit
            </Link>
            <Button
              variant="outline"
              size="sm"
              loading={busyAction === 'visibility'}
              onClick={handleToggleVisibility}
            >
              {visibility === 'PUBLIC' ? 'Move to Draft' : 'Publish'}
            </Button>
            {hasGithubUrl && !githubVerified && (
              <Button
                variant="outline"
                size="sm"
                loading={busyAction === 'verify-github'}
                onClick={handleVerifyGithub}
              >
                <ShieldCheck size={14} className="text-mint" />
                Verify GitHub Repo
              </Button>
            )}
            {githubVerified && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-mint">
                <CheckCircle2 size={14} />
                GitHub Verified
              </span>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={14} />
              Delete
            </Button>
          </>
        )}

        {isAuthenticated && !isOwner && (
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

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={busyAction === 'delete'}
        title="Delete project?"
        description={`This archives "${projectName}" and removes it from public project discovery.`}
        confirmLabel="Archive Project"
      />

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report project"
        description="Flag spam, impersonation, malicious links, or policy violations for moderator review."
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <Input
            label="Reason *"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="e.g. Impersonation or misleading repository claim"
            required
          />
          <Textarea
            label="Additional Details"
            rows={3}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Provide helpful context for moderators"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setReportOpen(false)}
              disabled={busyAction === 'report'}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={busyAction === 'report'}
            >
              Submit Report
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
