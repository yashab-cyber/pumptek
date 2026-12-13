import type { Metadata } from 'next';
import { HelpCircle } from 'lucide-react';
import { REPUTATION_RULES } from '@/lib/services/reputation.service';
import { HelpCenter } from '@/components/help/help-center';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Help Center',
  description:
    'Guides and answers for publishing technology projects, negotiating immutable collaborations, verifying Solana wallets safely, and earning reputation on PumpTek.',
};

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-10">
      <header className="rounded-3xl border border-line bg-panel p-6 sm:p-10 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="mint">
            <HelpCircle size={12} />
            Documentation & FAQ
          </Badge>
          <Badge tone="default">Non-Custodial Platform Guide</Badge>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          PumpTek Help Center
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted sm:text-base">
          Everything developers, Pump.fun creators, and community members need
          to ship verified projects, negotiate immutable collaboration terms,
          prove wallet ownership safely, and earn reputation cleanly.
        </p>
      </header>

      <HelpCenter rules={REPUTATION_RULES} />
    </div>
  );
}
