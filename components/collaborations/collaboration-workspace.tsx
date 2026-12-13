'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileEdit,
  Flag,
  History,
  Plus,
  Rocket,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

type Participant = {
  user_id: string;
  role: string;
  is_required_approver: boolean;
  public_publication_consent: boolean;
  user: {
    id: string;
    username: string | null;
    display_name: string | null;
    primary_role: string;
    is_verified: boolean;
  } | null;
};

type AgreementVersion = {
  id: string;
  version_number: number;
  author_id: string;
  proposal_description: string;
  partnership_objective: string;
  proposed_responsibilities: string;
  launch_strategy: string | null;
  expected_contributions: string | null;
  proposed_token_allocation: string | null;
  revenue_sharing_terms: string | null;
  development_responsibilities: string | null;
  community_responsibilities: string | null;
  timeline: string | null;
  conditions: string | null;
  additional_agreements: string | null;
  terms_verified_label: string;
  created_at: string;
  author: { id: string; username: string | null; display_name: string | null } | null;
  approvals: Array<{ user_id: string; approved_at: string; note: string | null }>;
};

type Milestone = {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: string;
  owner: { id: string; username: string | null; display_name: string | null } | null;
};

type Activity = {
  id: string;
  action_type: string;
  summary: string;
  created_at: string;
  actor: { id: string; username: string | null; display_name: string | null } | null;
};

export function CollaborationWorkspace({
  collaboration,
  versions,
  milestones: initialMilestones,
  activities,
  linkedLaunchId,
  currentUserId,
}: {
  collaboration: {
    id: string;
    title: string;
    status: string;
    is_public: boolean;
    approved_version_id: string | null;
    project: {
      id: string;
      slug: string;
      name: string;
      tagline: string;
    } | null;
    participants: Participant[];
  };
  versions: AgreementVersion[];
  milestones: Milestone[];
  activities: Activity[];
  linkedLaunchId: string | null;
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<
    'overview' | 'agreements' | 'milestones' | 'timeline'
  >('overview');
  const [addedMilestones, setAddedMilestones] = React.useState<Milestone[]>([]);
  const [patchedStatuses, setPatchedStatuses] = React.useState<
    Record<string, string>
  >({});
  const milestones = React.useMemo(() => {
    const seen = new Set(initialMilestones.map((m) => m.id));
    return [
      ...initialMilestones,
      ...addedMilestones.filter((m) => !seen.has(m.id)),
    ].map((m) =>
      patchedStatuses[m.id] ? { ...m, status: patchedStatuses[m.id] } : m
    );
  }, [initialMilestones, addedMilestones, patchedStatuses]);

  const latestVersion = versions[0];
  const myParticipant = collaboration.participants.find(
    (p) => p.user_id === currentUserId
  );
  const myApproval = latestVersion?.approvals.find(
    (a) => a.user_id === currentUserId
  );

  // Revision form state
  const [reviseOpen, setReviseOpen] = React.useState(false);
  const [revDescription, setRevDescription] = React.useState(
    latestVersion?.proposal_description ?? ''
  );
  const [revObjective, setRevObjective] = React.useState(
    latestVersion?.partnership_objective ?? ''
  );
  const [revResponsibilities, setRevResponsibilities] = React.useState(
    latestVersion?.proposed_responsibilities ?? ''
  );
  const [revLaunchStrategy, setRevLaunchStrategy] = React.useState(
    latestVersion?.launch_strategy ?? ''
  );
  const [revTokenAlloc, setRevTokenAlloc] = React.useState(
    latestVersion?.proposed_token_allocation ?? ''
  );
  const [revRevenue, setRevRevenue] = React.useState(
    latestVersion?.revenue_sharing_terms ?? ''
  );
  const [revTimeline, setRevTimeline] = React.useState(
    latestVersion?.timeline ?? ''
  );

  // Milestones & timeline update state
  const [milestoneTitle, setMilestoneTitle] = React.useState('');
  const [milestoneDue, setMilestoneDue] = React.useState('');
  const [updateText, setUpdateText] = React.useState('');
  const [confirmTransition, setConfirmTransition] = React.useState<
    'REJECTED' | 'CANCELLED' | 'DISPUTED' | null
  >(null);
  const [transitionReason, setTransitionReason] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);

  // Realtime collaboration timeline subscription
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`collab-activity:${collaboration.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'collaboration_activities',
          filter: `collaboration_id=eq.${collaboration.id}`,
        },
        () => {
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [collaboration.id, router]);

  async function handleApproveLatest() {
    if (!latestVersion) return;
    setBusy('approve');
    try {
      const res = await fetch(`/api/collaborations/${collaboration.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionId: latestVersion.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Approval failed', description: json.error, tone: 'error' });
        return;
      }
      toast({
        title:
          json.data.status === 'ACCEPTED'
            ? 'Agreement mutually approved!'
            : 'Approval recorded',
        tone: 'success',
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleRevisionSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy('revise');
    try {
      const res = await fetch(
        `/api/collaborations/${collaboration.id}/revisions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proposalDescription: revDescription,
            partnershipObjective: revObjective,
            proposedResponsibilities: revResponsibilities,
            launchStrategy: revLaunchStrategy || null,
            proposedTokenAllocation: revTokenAlloc || null,
            revenueSharingTerms: revRevenue || null,
            timeline: revTimeline || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Revision failed', description: json.error, tone: 'error' });
        return;
      }
      toast({
        title: 'Revision submitted',
        description: 'A new immutable agreement version was created.',
        tone: 'success',
      });
      setReviseOpen(false);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleTransition(nextStatus: string, reason?: string) {
    setBusy('transition');
    try {
      const res = await fetch(
        `/api/collaborations/${collaboration.id}/transition`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nextStatus, reason: reason || null }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Status update failed', description: json.error, tone: 'error' });
        return;
      }
      toast({
        title: `Status updated to ${json.data.status}`,
        tone: 'success',
      });
      setConfirmTransition(null);
      setTransitionReason('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleConsentToggle() {
    if (!myParticipant) return;
    setBusy('consent');
    try {
      const res = await fetch(`/api/collaborations/${collaboration.id}/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: !myParticipant.public_publication_consent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Visibility update failed', description: json.error, tone: 'error' });
        return;
      }
      toast({
        title: json.data.isPublic
          ? 'Collaboration is now publicly visible'
          : 'Your publication preference was saved',
        tone: 'info',
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleAddMilestone(event: React.FormEvent) {
    event.preventDefault();
    if (!milestoneTitle.trim()) return;
    setBusy('milestone');
    try {
      const res = await fetch(
        `/api/collaborations/${collaboration.id}/milestones`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: milestoneTitle.trim(),
            dueDate: milestoneDue || null,
            status: 'PLANNED',
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Failed to add milestone', description: json.error, tone: 'error' });
        return;
      }
      setAddedMilestones((prev) => [...prev, json.data]);
      setMilestoneTitle('');
      setMilestoneDue('');
      toast({ title: 'Milestone created', tone: 'success' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleMilestone(m: Milestone) {
    const nextStatus =
      m.status === 'PLANNED'
        ? 'IN_PROGRESS'
        : m.status === 'IN_PROGRESS'
          ? 'COMPLETED'
          : 'PLANNED';
    const res = await fetch(
      `/api/collaborations/${collaboration.id}/milestones`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId: m.id, status: nextStatus }),
      }
    );
    const json = await res.json();
    if (res.ok) {
      setPatchedStatuses((prev) => ({
        ...prev,
        [m.id]: String(json.data.status),
      }));
      router.refresh();
    }
  }

  async function handlePostUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!updateText.trim()) return;
    setBusy('update');
    try {
      const res = await fetch(`/api/collaborations/${collaboration.id}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: updateText.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: 'Failed to post update', description: json.error, tone: 'error' });
        return;
      }
      setUpdateText('');
      toast({ title: 'Update added to timeline', tone: 'success' });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const canNegotiate = ['PENDING', 'UNDER_REVIEW', 'NEGOTIATING'].includes(
    collaboration.status
  );
  const isApprovedOrActive = ['ACCEPTED', 'ACTIVE', 'COMPLETED'].includes(
    collaboration.status
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-line bg-panel p-6 sm:p-8 shadow-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">{collaboration.status}</Badge>
              {collaboration.is_public ? (
                <Badge tone="emerald">
                  <Eye size={12} />
                  Mutually Public
                </Badge>
              ) : (
                <Badge tone="default">
                  <EyeOff size={12} />
                  Private Workspace
                </Badge>
              )}
              {latestVersion && (
                <Badge
                  tone={
                    latestVersion.terms_verified_label === 'MUTUALLY_APPROVED'
                      ? 'mint'
                      : 'amber'
                  }
                >
                  {latestVersion.terms_verified_label === 'MUTUALLY_APPROVED'
                    ? `v${latestVersion.version_number} Mutually Approved`
                    : `v${latestVersion.version_number} Unverified Off-Platform Terms`}
                </Badge>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">
              {collaboration.title}
            </h1>
            {collaboration.project && (
              <p className="mt-1 text-sm text-muted">
                Project:{' '}
                <Link
                  href={`/projects/${collaboration.project.slug}` as Route}
                  className="font-medium text-mint hover:underline"
                >
                  {collaboration.project.name}
                </Link>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {canNegotiate && latestVersion && !myApproval && myParticipant && (
              <Button
                variant="primary"
                size="sm"
                loading={busy === 'approve'}
                onClick={handleApproveLatest}
              >
                <ShieldCheck size={15} />
                Approve v{latestVersion.version_number}
              </Button>
            )}
            {canNegotiate && myParticipant && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviseOpen(true)}
              >
                <FileEdit size={14} />
                Propose Revision
              </Button>
            )}
            {collaboration.status === 'ACCEPTED' && (
              <Button
                variant="secondary"
                size="sm"
                loading={busy === 'transition'}
                onClick={() => handleTransition('ACTIVE')}
              >
                Start Active Work
              </Button>
            )}
            {collaboration.status === 'ACTIVE' && (
              <Button
                variant="primary"
                size="sm"
                loading={busy === 'transition'}
                onClick={() => handleTransition('COMPLETED')}
              >
                Mark Completed
              </Button>
            )}
            {isApprovedOrActive && (
              <Link
                href={
                  (linkedLaunchId
                    ? `/launches/${linkedLaunchId}`
                    : `/launches/new?projectId=${collaboration.project?.id ?? ''}&collaborationId=${collaboration.id}`) as Route
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigoAccent/40 bg-indigoAccent/15 px-3 text-xs font-semibold text-indigo-200 hover:bg-indigoAccent/25"
              >
                <Rocket size={14} />
                {linkedLaunchId ? 'View Linked Launch' : 'Prepare Launch Entry'}
              </Link>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
          {[
            { id: 'overview' as const, label: 'Overview & Participants' },
            {
              id: 'agreements' as const,
              label: `Agreement History (${versions.length})`,
            },
            {
              id: 'milestones' as const,
              label: `Milestones (${milestones.length})`,
            },
            {
              id: 'timeline' as const,
              label: `Activity Timeline (${activities.length})`,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-mint text-ink'
                  : 'border border-line bg-ink/60 text-muted hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
            <h2 className="text-base font-semibold text-foreground">
              Current Terms Summary (v{latestVersion?.version_number ?? 1})
            </h2>
            {latestVersion ? (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted">
                    Partnership Objective
                  </p>
                  <p className="mt-1 text-slate-200">
                    {latestVersion.partnership_objective}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted">
                    Proposal Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-300">
                    {latestVersion.proposal_description}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted">
                    Proposed Responsibilities
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-300">
                    {latestVersion.proposed_responsibilities}
                  </p>
                </div>
                {latestVersion.launch_strategy && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted">
                      Launch Strategy
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-300">
                      {latestVersion.launch_strategy}
                    </p>
                  </div>
                )}
                {(latestVersion.proposed_token_allocation ||
                  latestVersion.revenue_sharing_terms ||
                  latestVersion.timeline) && (
                  <div className="grid gap-3 rounded-xl border border-line bg-ink/50 p-4 sm:grid-cols-3 text-xs">
                    <div>
                      <span className="text-muted">Token Allocation</span>
                      <p className="mt-1 font-medium text-foreground">
                        {latestVersion.proposed_token_allocation ?? 'N/A'}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted">Revenue Terms</span>
                      <p className="mt-1 font-medium text-foreground">
                        {latestVersion.revenue_sharing_terms ?? 'N/A'}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted">Timeline</span>
                      <p className="mt-1 font-medium text-foreground">
                        {latestVersion.timeline ?? 'TBD'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">No agreement versions found.</p>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
              <h2 className="text-base font-semibold text-foreground">
                Participants & Sign-Off
              </h2>
              <div className="space-y-3">
                {collaboration.participants.map((p) => {
                  const approvedLatest = latestVersion?.approvals.some(
                    (a) => a.user_id === p.user_id
                  );
                  return (
                    <div
                      key={p.user_id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-ink/50 p-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {p.user?.display_name ??
                            p.user?.username ??
                            'Participant'}
                        </p>
                        <p className="text-[11px] text-muted">{p.role}</p>
                      </div>
                      <Badge tone={approvedLatest ? 'mint' : 'amber'}>
                        {approvedLatest ? 'Approved' : 'Pending Sign-off'}
                      </Badge>
                    </div>
                  );
                })}
              </div>

              {isApprovedOrActive && myParticipant && (
                <div className="border-t border-line pt-4 space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Privacy & Public Showcase
                  </p>
                  <p className="text-xs text-muted">
                    Collaboration becomes publicly visible only when all
                    required parties opt in.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={busy === 'consent'}
                    onClick={handleConsentToggle}
                  >
                    {myParticipant.public_publication_consent
                      ? 'Withdraw Public Consent'
                      : 'Consent to Public Listing'}
                  </Button>
                </div>
              )}
            </div>

            {myParticipant &&
              !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(
                collaboration.status
              ) && (
                <div className="rounded-2xl border border-line bg-panel p-6 space-y-3">
                  <h2 className="text-sm font-semibold text-foreground">
                    Lifecycle & Safeguards
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {canNegotiate && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setConfirmTransition('REJECTED')}
                      >
                        Reject Proposal
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmTransition('CANCELLED')}
                    >
                      Cancel
                    </Button>
                    {['ACCEPTED', 'ACTIVE'].includes(collaboration.status) && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setConfirmTransition('DISPUTED')}
                      >
                        <Flag size={13} />
                        Flag Dispute
                      </Button>
                    )}
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {tab === 'agreements' && (
        <div className="space-y-4">
          {versions.map((ver) => (
            <div
              key={ver.id}
              className="rounded-2xl border border-line bg-panel p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <History size={16} className="text-mint" />
                  <span className="font-semibold text-foreground">
                    Agreement Version v{ver.version_number}
                  </span>
                  <Badge
                    tone={
                      ver.terms_verified_label === 'MUTUALLY_APPROVED'
                        ? 'mint'
                        : 'amber'
                    }
                  >
                    {ver.terms_verified_label}
                  </Badge>
                </div>
                <span className="text-xs text-muted">
                  Proposed by{' '}
                  {ver.author?.display_name ?? ver.author?.username ?? 'Member'}{' '}
                  · {formatRelativeDate(ver.created_at)}
                </span>
              </div>

              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase text-muted">Objective</p>
                  <p className="mt-1 text-slate-200">
                    {ver.partnership_objective}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase text-muted">
                    Responsibilities
                  </p>
                  <p className="mt-1 text-slate-300">
                    {ver.proposed_responsibilities}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                <span>Approvals recorded ({ver.approvals.length}):</span>
                {ver.approvals.map((app) => (
                  <Badge key={app.user_id} tone="emerald">
                    <CheckCircle2 size={11} />
                    {formatRelativeDate(app.approved_at)}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'milestones' && (
        <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
          <h2 className="text-base font-semibold text-foreground">
            Collaboration Milestones
          </h2>

          <form
            onSubmit={handleAddMilestone}
            className="grid gap-3 rounded-xl border border-dashed border-line p-4 sm:grid-cols-[1fr_160px_auto] sm:items-end"
          >
            <Input
              label="Milestone Title"
              value={milestoneTitle}
              onChange={(e) => setMilestoneTitle(e.target.value)}
              placeholder="e.g. Deploy testnet demo & community AMA"
              required
            />
            <Input
              label="Due Date"
              type="date"
              value={milestoneDue}
              onChange={(e) => setMilestoneDue(e.target.value)}
            />
            <Button type="submit" loading={busy === 'milestone'}>
              <Plus size={14} />
              Add Milestone
            </Button>
          </form>

          {milestones.length === 0 ? (
            <p className="text-sm text-muted">No milestones yet.</p>
          ) : (
            <div className="space-y-2.5">
              {milestones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleToggleMilestone(m)}
                  className="flex w-full items-center justify-between rounded-xl border border-line bg-ink/50 px-4 py-3 text-left hover:border-mint/40"
                >
                  <div className="flex items-center gap-3">
                    {m.status === 'COMPLETED' ? (
                      <CheckCircle2 size={18} className="text-mint" />
                    ) : (
                      <Clock size={18} className="text-indigoAccent" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {m.title}
                      </p>
                      <p className="text-xs text-muted">
                        Click to advance status · Current: {m.status}
                        {m.due_date ? ` · Due ${m.due_date}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge tone={m.status === 'COMPLETED' ? 'mint' : 'default'}>
                    {m.status}
                  </Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
          <h2 className="text-base font-semibold text-foreground">
            Activity Timeline
          </h2>

          <form onSubmit={handlePostUpdate} className="flex gap-2">
            <input
              value={updateText}
              onChange={(e) => setUpdateText(e.target.value)}
              placeholder="Share a progress update with participants..."
              className="flex-1 rounded-xl border border-line bg-ink/80 px-3.5 py-2.5 text-sm text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none"
              required
            />
            <Button type="submit" loading={busy === 'update'}>
              <Send size={14} />
              Post Update
            </Button>
          </form>

          <div className="space-y-3">
            {activities.map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-line/70 bg-ink/40 px-4 py-3 text-sm"
              >
                <div>
                  <span className="text-xs font-mono text-mint">
                    {act.action_type}
                  </span>
                  <p className="mt-0.5 text-slate-200">{act.summary}</p>
                  <p className="mt-1 text-xs text-muted">
                    by{' '}
                    {act.actor?.display_name ??
                      act.actor?.username ??
                      'Participant'}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {formatRelativeDate(act.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Propose Agreement Revision Modal */}
      <Dialog
        open={reviseOpen}
        onClose={() => setReviseOpen(false)}
        title="Propose Agreement Revision"
        description="Submitting a revision creates a new immutable agreement version and requires fresh approval from all participants."
      >
        <form onSubmit={handleRevisionSubmit} className="space-y-3">
          <Input
            label="Partnership Objective *"
            value={revObjective}
            onChange={(e) => setRevObjective(e.target.value)}
            required
          />
          <Textarea
            label="Proposal Description *"
            rows={3}
            value={revDescription}
            onChange={(e) => setRevDescription(e.target.value)}
            required
          />
          <Textarea
            label="Proposed Responsibilities *"
            rows={3}
            value={revResponsibilities}
            onChange={(e) => setRevResponsibilities(e.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Token Allocation"
              value={revTokenAlloc}
              onChange={(e) => setRevTokenAlloc(e.target.value)}
            />
            <Input
              label="Timeline"
              value={revTimeline}
              onChange={(e) => setRevTimeline(e.target.value)}
            />
          </div>
          <Input
            label="Launch Strategy"
            value={revLaunchStrategy}
            onChange={(e) => setRevLaunchStrategy(e.target.value)}
          />
          <Input
            label="Revenue-Sharing Terms"
            value={revRevenue}
            onChange={(e) => setRevRevenue(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setReviseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy === 'revise'}>
              Create New Version
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Lifecycle Confirmation Dialog */}
      <ConfirmDialog
        open={confirmTransition !== null}
        onClose={() => setConfirmTransition(null)}
        onConfirm={() => {
          if (confirmTransition) {
            return handleTransition(confirmTransition, transitionReason);
          }
        }}
        loading={busy === 'transition'}
        title={`Confirm status: ${confirmTransition ?? ''}`}
        description="This action updates collaboration state in the immutable timeline."
        confirmLabel={`Confirm ${confirmTransition ?? ''}`}
      />
    </div>
  );
}
