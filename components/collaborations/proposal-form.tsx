'use client';

import * as React from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Handshake, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export type SelectableProject = {
  id: string;
  name: string;
  owner_id: string;
  owner_name: string;
};

export type SelectablePartner = {
  id: string;
  label: string;
  role: string;
};

export function ProposalForm({
  projects,
  partners,
  currentUserId,
  defaultProjectId,
  defaultRecipientId,
}: {
  projects: SelectableProject[];
  partners: SelectablePartner[];
  currentUserId: string;
  defaultProjectId?: string;
  defaultRecipientId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [projectId, setProjectId] = React.useState(
    defaultProjectId ?? projects[0]?.id ?? ''
  );
  const selectedProject = projects.find((p) => p.id === projectId);
  const isOwnerSelected = selectedProject?.owner_id === currentUserId;

  const [recipientId, setRecipientId] = React.useState(
    defaultRecipientId ??
      (selectedProject && !isOwnerSelected
        ? selectedProject.owner_id
        : partners[0]?.id ?? '')
  );

  const [initiatorRole, setInitiatorRole] = React.useState<
    'DEVELOPER' | 'CREATOR' | 'CONTRIBUTOR'
  >(isOwnerSelected ? 'DEVELOPER' : 'CREATOR');
  const [recipientRole, setRecipientRole] = React.useState<
    'DEVELOPER' | 'CREATOR' | 'CONTRIBUTOR'
  >(isOwnerSelected ? 'CREATOR' : 'DEVELOPER');

  const [title, setTitle] = React.useState('');
  const [proposalDescription, setProposalDescription] = React.useState('');
  const [partnershipObjective, setPartnershipObjective] = React.useState('');
  const [proposedResponsibilities, setProposedResponsibilities] =
    React.useState('');
  const [launchStrategy, setLaunchStrategy] = React.useState('');
  const [expectedContributions, setExpectedContributions] = React.useState('');
  const [proposedTokenAllocation, setProposedTokenAllocation] =
    React.useState('');
  const [revenueSharingTerms, setRevenueSharingTerms] = React.useState('');
  const [developmentResponsibilities, setDevelopmentResponsibilities] =
    React.useState('');
  const [communityResponsibilities, setCommunityResponsibilities] =
    React.useState('');
  const [timeline, setTimeline] = React.useState('');
  const [conditions, setConditions] = React.useState('');
  const [additionalAgreements, setAdditionalAgreements] = React.useState('');

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/collaborations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          recipientId,
          initiatorRole,
          recipientRole,
          title: title.trim(),
          proposalDescription: proposalDescription.trim(),
          partnershipObjective: partnershipObjective.trim(),
          proposedResponsibilities: proposedResponsibilities.trim(),
          launchStrategy: launchStrategy.trim() || null,
          expectedContributions: expectedContributions.trim() || null,
          proposedTokenAllocation: proposedTokenAllocation.trim() || null,
          revenueSharingTerms: revenueSharingTerms.trim() || null,
          developmentResponsibilities:
            developmentResponsibilities.trim() || null,
          communityResponsibilities: communityResponsibilities.trim() || null,
          timeline: timeline.trim() || null,
          conditions: conditions.trim() || null,
          additionalAgreements: additionalAgreements.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to submit collaboration proposal.');
        return;
      }

      toast({
        title: 'Proposal submitted',
        description:
          'Agreement v1 recorded and recipient notified for review.',
        tone: 'success',
      });
      router.push(`/collaborations/${json.data.id}` as Route);
      router.refresh();
    } catch {
      setErrorMsg('Network error submitting proposal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-xs leading-5 text-amber-200">
        <ShieldAlert size={18} className="mt-0.5 shrink-0" />
        <p>
          <strong>Transparent Agreement Notice:</strong> All proposed
          responsibilities, token allocations, and off-platform revenue terms
          are marked <strong>Unverified</strong> until both participants review
          and explicitly approve the final snapshot. PumpTek records immutable
          agreement versions and does not enforce off-platform legal or revenue
          arrangements.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">
          Parties & Project
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Project *"
            value={projectId}
            onChange={(e) => {
              const nextId = e.target.value;
              setProjectId(nextId);
              const proj = projects.find((p) => p.id === nextId);
              if (!proj) return;
              if (proj.owner_id !== currentUserId) {
                setRecipientId(proj.owner_id);
              } else {
                setRecipientId((prev) =>
                  partners.some((partner) => partner.id === prev)
                    ? prev
                    : partners[0]?.id ?? ''
                );
              }
            }}
            required
          >
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name} ({proj.owner_name})
              </option>
            ))}
          </Select>

          {isOwnerSelected ? (
            <Select
              label="Invite Partner *"
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              required
            >
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.label} ({partner.role})
                </option>
              ))}
            </Select>
          ) : (
            <Input
              label="Recipient (Project Owner)"
              value={selectedProject?.owner_name ?? 'Project Owner'}
              disabled
            />
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Collaboration Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Pump.fun Community & Launch Partnership"
            required
          />
          <Select
            label="Your Role"
            value={initiatorRole}
            onChange={(e) =>
              setInitiatorRole(e.target.value as typeof initiatorRole)
            }
          >
            <option value="DEVELOPER">Developer</option>
            <option value="CREATOR">Pump.fun Creator</option>
            <option value="CONTRIBUTOR">Contributor</option>
          </Select>
          <Select
            label="Partner Role"
            value={recipientRole}
            onChange={(e) =>
              setRecipientRole(e.target.value as typeof recipientRole)
            }
          >
            <option value="CREATOR">Pump.fun Creator</option>
            <option value="DEVELOPER">Developer</option>
            <option value="CONTRIBUTOR">Contributor</option>
          </Select>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">
          Proposal & Responsibilities
        </h2>

        <Textarea
          label="Proposal Description * (minimum 20 characters)"
          rows={4}
          value={proposalDescription}
          onChange={(e) => setProposalDescription(e.target.value)}
          placeholder="Introduce your background, why this technology is a strong match, and how you want to collaborate."
          required
        />

        <Textarea
          label="Partnership Objective *"
          rows={2}
          value={partnershipObjective}
          onChange={(e) => setPartnershipObjective(e.target.value)}
          placeholder="Core goal of working together (e.g. community growth, beta release, assisted Pump.fun launch)."
          required
        />

        <Textarea
          label="Proposed Responsibilities Summary *"
          rows={3}
          value={proposedResponsibilities}
          onChange={(e) => setProposedResponsibilities(e.target.value)}
          placeholder="High-level division of responsibilities across product engineering, community, and launch execution."
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea
            label="Development Responsibilities"
            rows={3}
            value={developmentResponsibilities}
            onChange={(e) => setDevelopmentResponsibilities(e.target.value)}
            placeholder="Deliverables, maintenance, open-source commitments..."
          />
          <Textarea
            label="Community Responsibilities"
            rows={3}
            value={communityResponsibilities}
            onChange={(e) => setCommunityResponsibilities(e.target.value)}
            placeholder="Channels, moderation, AMAs, documentation, onboarding..."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea
            label="Launch Strategy (if applicable)"
            rows={3}
            value={launchStrategy}
            onChange={(e) => setLaunchStrategy(e.target.value)}
            placeholder="Pre-launch milestones, communication cadence, verification steps..."
          />
          <Textarea
            label="Expected Contributions"
            rows={3}
            value={expectedContributions}
            onChange={(e) => setExpectedContributions(e.target.value)}
            placeholder="Expected time commitment, technical or creator assets..."
          />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">
          Allocations, Timeline & Conditions
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Proposed Token Allocation (if applicable)"
            value={proposedTokenAllocation}
            onChange={(e) => setProposedTokenAllocation(e.target.value)}
            placeholder="Optional — clearly labeled unverified until mutual sign-off"
          />
          <Input
            label="Timeline"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            placeholder="e.g. 4 weeks from kickoff to beta release"
          />
        </div>

        <Textarea
          label="Revenue-Sharing Terms (if applicable)"
          rows={2}
          value={revenueSharingTerms}
          onChange={(e) => setRevenueSharingTerms(e.target.value)}
          placeholder="Optional off-platform terms discussed by both parties"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea
            label="Conditions"
            rows={2}
            value={conditions}
            onChange={(e) => setConditions(e.target.value)}
            placeholder="Prerequisites before launch or public announcement"
          />
          <Textarea
            label="Additional Agreements"
            rows={2}
            value={additionalAgreements}
            onChange={(e) => setAdditionalAgreements(e.target.value)}
            placeholder="IP ownership, open-source license, cancellation notice..."
          />
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          <Handshake size={16} />
          Submit Collaboration Proposal
        </Button>
      </div>
    </form>
  );
}
