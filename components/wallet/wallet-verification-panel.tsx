'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import type { Tables } from '@/types/database';
import { shortAddress } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

type BrowserSolanaProvider = {
  isConnected?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  signMessage: (
    message: Uint8Array,
    display?: string
  ) => Promise<{ signature: Uint8Array } | Uint8Array>;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function WalletVerificationPanel({
  initialWallets,
}: {
  initialWallets: Tables<'wallets'>[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [addedWallets, setAddedWallets] = React.useState<Tables<'wallets'>[]>(
    []
  );
  const [patchedWallets, setPatchedWallets] = React.useState<
    Record<string, Tables<'wallets'>>
  >({});
  const [removedWalletIds, setRemovedWalletIds] = React.useState<
    Record<string, true>
  >({});
  const wallets = React.useMemo(() => {
    const map = new Map<string, Tables<'wallets'>>();
    for (const w of [...addedWallets, ...initialWallets]) {
      if (!removedWalletIds[w.id] && !map.has(w.id)) {
        map.set(w.id, patchedWallets[w.id] ?? w);
      }
    }
    return Array.from(map.values());
  }, [initialWallets, addedWallets, patchedWallets, removedWalletIds]);
  const [address, setAddress] = React.useState('');
  const [label, setLabel] = React.useState('');
  const [isPublic, setIsPublic] = React.useState(true);
  const [challenge, setChallenge] = React.useState<{
    nonce: string;
    message: string;
    expires_at: string;
    wallet_address: string;
  } | null>(null);
  const [signature, setSignature] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function detectBrowserWallet() {
    const provider = (
      window as unknown as { solana?: BrowserSolanaProvider }
    ).solana;
    if (!provider) {
      setErrorMsg(
        'No browser Solana wallet extension detected. Paste your public Solana address manually to generate a challenge.'
      );
      return;
    }
    try {
      const res = await provider.connect();
      const pub = res.publicKey?.toString() ?? provider.publicKey?.toString();
      if (pub) setAddress(pub);
    } catch {
      setErrorMsg('Wallet connection cancelled.');
    }
  }

  async function requestChallenge(event: React.FormEvent) {
    event.preventDefault();
    setBusy('challenge');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/wallets/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: address.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Could not issue challenge.');
        return;
      }
      setChallenge(json.data);
      setSignature('');
    } finally {
      setBusy(null);
    }
  }

  async function signWithBrowserWallet() {
    if (!challenge) return;
    const provider = (
      window as unknown as { solana?: BrowserSolanaProvider }
    ).solana;
    if (!provider) {
      setErrorMsg(
        'No browser Solana wallet found. Sign the challenge message in your wallet/CLI and paste the Base64/Base58/Hex signature below.'
      );
      return;
    }

    setBusy('sign');
    setErrorMsg(null);
    try {
      await provider.connect();
      const msgBytes = new TextEncoder().encode(challenge.message);
      const signed = await provider.signMessage(msgBytes, 'utf8');
      const sigBytes =
        signed instanceof Uint8Array ? signed : signed.signature;
      setSignature(bytesToBase64(sigBytes));
    } catch {
      setErrorMsg('Wallet message signing was cancelled or rejected.');
    } finally {
      setBusy(null);
    }
  }

  async function submitVerification(event: React.FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    setBusy('verify');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/wallets/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: challenge.wallet_address,
          nonce: challenge.nonce,
          signature: signature.trim(),
          label: label.trim() || null,
          isPublic,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Signature verification failed.');
        return;
      }
      const walletRow = json.data as Tables<'wallets'>;
      setAddedWallets((prev) => [
        walletRow,
        ...prev.filter((w) => w.id !== walletRow.id),
      ]);
      setPatchedWallets((prev) => ({ ...prev, [walletRow.id]: walletRow }));
      setRemovedWalletIds((prev) => {
        if (!prev[walletRow.id]) return prev;
        const next = { ...prev };
        delete next[walletRow.id];
        return next;
      });
      setChallenge(null);
      setSignature('');
      setAddress('');
      setLabel('');
      toast({
        title: 'Solana wallet verified',
        description: 'Ed25519 signature verified server-side.',
        tone: 'success',
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function toggleWalletVisibility(wallet: Tables<'wallets'>) {
    const res = await fetch('/api/wallets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        walletId: wallet.id,
        isPublic: !wallet.is_public,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setPatchedWallets((prev) => ({
        ...prev,
        [wallet.id]: json.data as Tables<'wallets'>,
      }));
      router.refresh();
    }
  }

  async function removeWallet(walletId: string) {
    const res = await fetch('/api/wallets', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ walletId }),
    });
    if (res.ok) {
      setRemovedWalletIds((prev) => ({ ...prev, [walletId]: true }));
      toast({ title: 'Wallet removed', tone: 'info' });
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-mint/25 bg-mint/5 p-4 text-xs leading-5 text-slate-200">
        <p className="flex items-center gap-2 font-semibold text-mint">
          <KeyRound size={15} />
          Non-Custodial Wallet Verification
        </p>
        <p className="mt-1 text-muted">
          PumpTek verifies wallet ownership strictly via single-use signed
          messages (Ed25519). We <strong>never</strong> request private keys,
          seed phrases, or transaction approvals.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {/* Existing linked wallets */}
      {wallets.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Your Linked Wallets
          </h3>
          {wallets.map((w) => (
            <div
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-ink/60 px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-medium text-foreground">
                    {shortAddress(w.address)}
                  </span>
                  <Badge
                    tone={
                      w.verification_status === 'WALLET_SIGNED'
                        ? 'mint'
                        : 'amber'
                    }
                  >
                    {w.verification_status}
                  </Badge>
                  {w.label && <Badge tone="default">{w.label}</Badge>}
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {w.address}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleWalletVisibility(w)}
                >
                  {w.is_public ? <Eye size={13} /> : <EyeOff size={13} />}
                  {w.is_public ? 'Public' : 'Private'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeWallet(w.id)}
                >
                  <Trash2 size={14} className="text-rose-400" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!challenge ? (
        <form onSubmit={requestChallenge} className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <Input
                label="Solana Public Key Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Base58 Solana public address"
                required
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={detectBrowserWallet}
            >
              <Wallet size={14} />
              Use Browser Wallet
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Optional Label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Main Creator Wallet"
            />
            <label className="flex items-center gap-2 pt-6 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded border-line bg-ink text-mint"
              />
              Display verified public address on my PumpTek profile
            </label>
          </div>

          <Button type="submit" loading={busy === 'challenge'}>
            Generate Single-Use Sign-In Challenge
          </Button>
        </form>
      ) : (
        <form
          onSubmit={submitVerification}
          className="space-y-4 rounded-2xl border border-line bg-ink/50 p-5"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">
              Sign Challenge Message
            </p>
            <span className="text-xs text-muted">
              Expires in 5 minutes · Single-use nonce
            </span>
          </div>

          <pre className="overflow-x-auto rounded-xl border border-line bg-ink p-3 text-xs text-slate-300">
            {challenge.message}
          </pre>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busy === 'sign'}
              onClick={signWithBrowserWallet}
            >
              <Wallet size={14} />
              Sign with Connected Browser Wallet
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setChallenge(null)}
            >
              Cancel
            </Button>
          </div>

          <Textarea
            label="Ed25519 Signature (Base58, Base64, or Hex) *"
            rows={2}
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            placeholder="Paste signature produced by signing the exact challenge text above"
            required
          />

          <Button type="submit" variant="primary" loading={busy === 'verify'}>
            <ShieldCheck size={15} />
            Verify Signature & Link Wallet
          </Button>
        </form>
      )}
    </div>
  );
}
