import type { Metadata } from 'next';
import Link from 'next/link';
import {
  FileText,
  Scale,
  AlertTriangle,
  Handshake,
  Award,
  ArrowRight,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms governing use of PumpTek, non-custodial boundaries, unverified off-platform collaboration agreements, token provenance tiers, and community standards.',
};

const SECTIONS = [
  { id: 'acceptance', label: '1. Platform Role & Affiliation' },
  { id: 'non-custodial', label: '2. Non-Custodial & No-Advice Rule' },
  { id: 'agreements', label: '3. Collaboration Agreement Disclaimer' },
  { id: 'launches', label: '4. Launches & Provenance Badges' },
  { id: 'reputation', label: '5. Reputation & Fair Conduct' },
  { id: 'content', label: '6. User Content & Moderation' },
  { id: 'liability', label: '7. Disclaimers & Liability' },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
      <header className="rounded-3xl border border-line bg-panel p-6 sm:p-10 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="indigo">Terms & Governance</Badge>
          <Badge tone="default">Effective: December 14, 2026</Badge>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          PumpTek Terms of Service
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted sm:text-base">
          By accessing or using PumpTek, you agree to abide by these Terms of
          Service. Please read the non-custodial, financial, and off-platform
          collaboration agreement disclaimers carefully before publishing
          projects, approving partnerships, or linking token launches.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <Scale size={18} className="text-mint" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              Not Financial Advice
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Nothing on PumpTek constitutes investment, legal, or tax advice or
              promises token returns.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <Handshake size={18} className="text-indigo-300" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              Unverified Off-Platform Terms
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Proposal snapshots record mutual workflow consent but do not
              legally enforce off-platform payouts.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <Award size={18} className="text-mint" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              Earned Trust Only
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Badges verify cryptographic wallet control or GitHub repo ownership
              only—never token quality.
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav
            aria-label="Terms of service sections"
            className="rounded-2xl border border-line bg-panel p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Sections
            </p>
            <ul className="mt-3 space-y-1.5 text-xs">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block rounded-lg px-2.5 py-1.5 text-muted transition hover:bg-white/5 hover:text-mint"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="space-y-6">
          <section
            id="acceptance"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              1. Platform Role & Independence
            </h2>
            <p className="text-sm leading-7 text-muted">
              PumpTek provides software discovery, developer and creator
              directories, collaboration proposal tracking, messaging, community
              forums, and informational token launch listings. PumpTek is
              operated independently and is{' '}
              <strong className="text-foreground">
                not affiliated with, endorsed by, or an agent of Pump.fun
              </strong>
              . You are responsible for safeguarding your login credentials and
              all external accounts you link.
            </p>
          </section>

          <section
            id="non-custodial"
            className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-6 sm:p-8 space-y-3"
          >
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle size={18} />
              <h2 className="text-lg font-semibold">
                2. Non-Custodial Model & No Financial Guarantees
              </h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm leading-7 text-slate-200">
              <li>
                PumpTek does <strong>not</strong> custody funds, deploy tokens on
                your behalf, broker trades, or execute blockchain swaps.
              </li>
              <li>
                PumpTek makes zero guarantees regarding token liquidity, market
                capitalization, community adoption, or investment returns.
              </li>
              <li>
                Any blockchain transaction you initiate externally (such as on
                Pump.fun or Solana) happens solely under your control and at
                your own risk. Never share wallet recovery phrases or private
                keys with anyone claiming to represent PumpTek.
              </li>
            </ul>
          </section>

          <section
            id="agreements"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              3. Collaboration Proposals & Agreement Disclaimers
            </h2>
            <p className="text-sm leading-7 text-muted">
              Our Collaboration Engine helps technology developers and Pump.fun
              creators negotiate responsibilities, timelines, and proposed
              arrangements cleanly before going public:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm leading-7 text-muted">
              <li>
                Every proposal and counter-revision creates an immutable{' '}
                <code>agreement_versions</code> snapshot requiring individual
                participant sign-off.
              </li>
              <li>
                All commercial, token-allocation, and revenue-sharing terms
                recorded on-platform carry the explicit label{' '}
                <code>UNVERIFIED_OFF_PLATFORM</code>.
              </li>
              <li>
                PumpTek does not determine legal intellectual property
                ownership, form legal partnerships, escrow funds, or enforce
                revenue-sharing terms off-platform. Collaborators remain solely
                responsible for executing formal written legal agreements where
                necessary.
              </li>
            </ul>
          </section>

          <section
            id="launches"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              4. Assisted Launches & Provenance Badges
            </h2>
            <p className="text-sm leading-7 text-muted">
              Submitted token launch pages require valid Solana Base58 mint
              formatting, allowed <code>https://pump.fun/...</code> URLs, and
              collaborator confirmation when linked to a collaboration.
              Provenance tiers (`USER_SUBMITTED`, `WALLET_SIGNED`,
              `ONCHAIN_VERIFIED`, `EXTERNAL_INTEGRATION`) indicate only the
              technical source of verification—they are{' '}
              <strong className="text-foreground">
                not audits, financial endorsements, or safety guarantees
              </strong>
              .
            </p>
          </section>

          <section
            id="reputation"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              5. Reputation Rules & Prohibited Conduct
            </h2>
            <p className="text-sm leading-7 text-muted">
              Platform reputation points and XP exist to recognize authentic
              software building and collaborative delivery. You agree not to:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm leading-7 text-muted">
              <li>
                Farm XP using automated bots, Sybil accounts, spam discussions,
                or fabricated collaboration completions.
              </li>
              <li>
                Impersonate developers, claim unowned GitHub repositories or
                token launches, or falsify verification evidence.
              </li>
              <li>
                Post phishing links, malicious payloads, harassment, or
                unauthorized solicitation via direct messages or comments.
              </li>
              <li>
                Attempt to bypass rate limits, authentication checks, or
                PostgreSQL Row Level Security policies.
              </li>
            </ul>
          </section>

          <section
            id="content"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              6. User Content, Ownership & Moderation
            </h2>
            <p className="text-sm leading-7 text-muted">
              You retain ownership of software, descriptions, and media you
              publish on PumpTek. By publishing public listings or discussions,
              you grant PumpTek a worldwide, non-exclusive license to host,
              display, search-index, and link that content across platform
              directories. Moderators and administrators may flag content, remove
              violating entries, roll back abusive reputation events, or suspend
              accounts with actions logged to audit trails.
            </p>
          </section>

          <section
            id="liability"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              7. Disclaimers & Limitation of Liability
            </h2>
            <p className="text-sm leading-7 text-muted">
              PumpTek is provided &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; without warranties of merchantability, uptime,
              fitness for a particular purpose, or third-party counterparty
              performance. To the maximum extent permitted by law, PumpTek and
              its maintainers are not liable for lost profits, token losses,
              off-platform partner disputes, or third-party smart-contract or
              blockchain events.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 pt-2 text-xs">
              <Link
                href="/privacy"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 font-medium text-foreground hover:border-mint/50"
              >
                <FileText size={14} />
                Read Privacy Policy
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/help"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 font-medium text-foreground hover:border-mint/50"
              >
                Visit Help Center
                <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
