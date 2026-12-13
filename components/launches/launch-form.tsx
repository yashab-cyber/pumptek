'use client';

import * as React from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function LaunchForm({
  projects,
  collaborations,
  defaultProjectId,
  defaultCollaborationId,
}: {
  projects: Array<{ id: string; name: string }>;
  collaborations: Array<{ id: string; title: string; project_id: string; status: string }>;
  defaultProjectId?: string;
  defaultCollaborationId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [projectId, setProjectId] = React.useState(
    defaultProjectId ?? projects[0]?.id ?? ''
  );
  const [collaborationId, setCollaborationId] = React.useState(
    defaultCollaborationId ?? ''
  );
  const [tokenName, setTokenName] = React.useState('');
  const [tokenSymbol, setTokenSymbol] = React.useState('');
  const [mintAddress, setMintAddress] = React.useState('');
  const [pumpFunUrl, setPumpFunUrl] = React.useState('');
  const [creatorWallet, setCreatorWallet] = React.useState('');
  const [network, setNetwork] = React.useState<'solana-mainnet' | 'solana-devnet'>(
    'solana-mainnet'
  );
  const [launchStatus, setLaunchStatus] = React.useState('PLANNING');
  const [isPublic, setIsPublic] = React.useState(false);
  const [descriptionNote, setDescriptionNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const matchingCollabs = collaborations.filter(
    (c) => c.project_id === projectId
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/launches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          collaborationId: collaborationId || null,
          tokenName: tokenName.trim(),
          tokenSymbol: tokenSymbol.trim(),
          mintAddress: mintAddress.trim() || null,
          pumpFunUrl: pumpFunUrl.trim() || null,
          creatorWallet: creatorWallet.trim() || null,
          network,
          launchStatus,
          isPublic,
          descriptionNote: descriptionNote.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to register launch entry.');
        return;
      }

      toast({
        title: 'Launch record saved',
        description: `Recorded with verification tier: ${json.data.verification_tier}.`,
        tone: 'success',
      });
      router.push(`/launches/${json.data.id}` as Route);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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
          Project & Collaboration Link
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Project *"
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setCollaborationId('');
            }}
            required
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Select
            label="Linked Collaboration (Recommended)"
            value={collaborationId}
            onChange={(e) => setCollaborationId(e.target.value)}
          >
            <option value="">None (solo owner entry)</option>
            {matchingCollabs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">
          Token Metadata & Provenance
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Token Name *"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="e.g. PumpTek Tools"
            required
          />
          <Input
            label="Ticker Symbol *"
            value={tokenSymbol}
            onChange={(e) => setTokenSymbol(e.target.value)}
            placeholder="e.g. PTEK"
            required
          />
          <Select
            label="Solana Network"
            value={network}
            onChange={(e) =>
              setNetwork(e.target.value as 'solana-mainnet' | 'solana-devnet')
            }
          >
            <option value="solana-mainnet">Solana Mainnet</option>
            <option value="solana-devnet">Solana Devnet</option>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Solana Mint Address"
            value={mintAddress}
            onChange={(e) => setMintAddress(e.target.value)}
            placeholder="Optional Base58 mint public key"
          />
          <Input
            label="Creator Wallet Public Key"
            value={creatorWallet}
            onChange={(e) => setCreatorWallet(e.target.value)}
            placeholder="Optional — upgraded to WALLET_SIGNED if verified"
          />
        </div>

        <Input
          label="Official Pump.fun URL"
          value={pumpFunUrl}
          onChange={(e) => setPumpFunUrl(e.target.value)}
          placeholder="https://pump.fun/coin/..."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Launch Status"
            value={launchStatus}
            onChange={(e) => setLaunchStatus(e.target.value)}
          >
            <option value="PLANNING">Planning</option>
            <option value="PREPARING">Preparing</option>
            <option value="APPROVED_BY_COLLABORATORS">
              Approved by Collaborators
            </option>
            <option value="LAUNCHED">Launched on Pump.fun</option>
            <option value="GRADUATED">Graduated (requires verification)</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>

          <label className="flex items-center gap-2 pt-6 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded border-line bg-ink text-mint"
            />
            List in public Launch Directory (requires collaborator approval)
          </label>
        </div>

        <Textarea
          label="Launch Notes"
          rows={3}
          value={descriptionNote}
          onChange={(e) => setDescriptionNote(e.target.value)}
          placeholder="Explain how this launch supports the underlying software project."
        />
      </div>

      <div className="flex justify-end gap-3">
        <Button type="submit" variant="primary" size="lg" loading={saving}>
          <Rocket size={16} />
          Save Launch Listing
        </Button>
      </div>
    </form>
  );
}
