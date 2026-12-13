import type { Metadata } from 'next';
import Link from 'next/link';
import { LockKeyhole, ShieldAlert, Eye, Database, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How PumpTek handles authentication, public builder profiles, Solana wallet verification metadata, messaging privacy, and security protections.',
};

const SECTIONS = [
  { id: 'scope', label: '1. Scope & Platform Identity' },
  { id: 'collected', label: '2. Information We Process' },
  { id: 'never-collected', label: '3. What PumpTek Never Collects' },
  { id: 'visibility', label: '4. Public vs. Private Visibility' },
  { id: 'sharing', label: '5. Infrastructure & Third Parties' },
  { id: 'retention', label: '6. Retention & User Controls' },
  { id: 'security', label: '7. Cookies & Security Practices' },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
      <header className="rounded-3xl border border-line bg-panel p-6 sm:p-10 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="mint">Legal & Privacy</Badge>
          <Badge tone="default">Last Updated: December 14, 2026</Badge>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          PumpTek Privacy Policy
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted sm:text-base">
          PumpTek connects technology developers and Pump.fun creators around
          transparent collaboration workflows. This Privacy Policy explains what
          account, project, wallet, and communication data PumpTek processes,
          how PostgreSQL Row Level Security (RLS) isolates private records, and
          what sensitive wallet credentials we strictly never touch.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <LockKeyhole size={18} className="text-mint" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              Zero Private Keys
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              We never ask for, process, or store wallet private keys, recovery
              seed phrases, or custodial signing authority.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <Eye size={18} className="text-indigo-300" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              Consent-Gated Privacy
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Collaborations and draft launches remain private to participants
              until all required parties grant publication consent.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-ink/70 p-4">
            <Database size={18} className="text-mint" />
            <h2 className="mt-2.5 text-sm font-semibold text-foreground">
              RLS Boundary Enforcement
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Direct messages, notifications, challenge nonces, and reports are
              restricted at the PostgreSQL Row Level Security layer.
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav
            aria-label="Privacy policy sections"
            className="rounded-2xl border border-line bg-panel p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              On this page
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
            id="scope"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              1. Scope & Platform Identity
            </h2>
            <p className="text-sm leading-7 text-muted">
              This policy applies to all public pages, workspaces, APIs, and
              realtime messaging features operated by PumpTek. PumpTek is an
              independent collaboration, discovery, and reputation ecosystem and
              is <strong className="text-foreground">not affiliated with Pump.fun</strong>.
            </p>
          </section>

          <section
            id="collected"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-4"
          >
            <h2 className="text-lg font-semibold text-foreground">
              2. Information We Process
            </h2>
            <ul className="space-y-3 text-sm leading-7 text-muted">
              <li>
                <strong className="text-foreground">
                  Account & Authentication Data:
                </strong>{' '}
                Email addresses, hashed password or magic-link authentication
                metadata, and optional GitHub OAuth account identifiers managed
                by Supabase Auth.
              </li>
              <li>
                <strong className="text-foreground">
                  Builder & Creator Profile Data:
                </strong>{' '}
                Username, display name, bio, avatar image, website or portfolio
                URLs, GitHub username, developer skills/tech stack, creator
                launch summaries, and collaboration availability flags.
              </li>
              <li>
                <strong className="text-foreground">
                  Projects, Agreements & Community Activity:
                </strong>{' '}
                Project listings, logos/banners stored in Supabase Storage,
                roadmap milestones, collaboration proposal drafts and immutable
                agreement snapshots, community discussions, poll votes,
                comments, reactions, and earned reputation event records.
              </li>
              <li>
                <strong className="text-foreground">
                  Public Solana Wallet Addresses & Verification Nonces:
                </strong>{' '}
                When you choose to verify a wallet, we store your public Base58
                Solana address, visibility preference, challenge nonce, message
                timestamps, and verification tier.
              </li>
              <li>
                <strong className="text-foreground">
                  Direct Messages, Notifications & Safety Logs:
                </strong>{' '}
                1:1 direct messages, participant read timestamps, block lists,
                abuse reports, moderation actions, immutable audit logs, and
                short-lived IP/user request counters used strictly for rate
                limiting.
              </li>
            </ul>
          </section>

          <section
            id="never-collected"
            className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-6 sm:p-8 space-y-3"
          >
            <div className="flex items-center gap-2 text-amber-300">
              <ShieldAlert size={18} />
              <h2 className="text-lg font-semibold">
                3. What PumpTek Never Collects
              </h2>
            </div>
            <p className="text-sm leading-7 text-slate-200">
              PumpTek is strictly non-custodial. We <strong>never</strong> request,
              collect, transmit, inspect, or store:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm leading-6 text-slate-300">
              <li>Wallet private keys, secret keys, or JSON keypair files.</li>
              <li>Mnemonic recovery phrases / seed phrases.</li>
              <li>
                Pre-signed transfer/swap approvals or autonomous transaction
                signing authority.
              </li>
            </ul>
          </section>

          <section
            id="visibility"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              4. Public vs. Private Data Visibility
            </h2>
            <p className="text-sm leading-7 text-muted">
              Because PumpTek is a public discovery network alongside private
              collaboration tooling, visibility varies strictly by record type:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm leading-7 text-muted">
              <li>
                <strong className="text-foreground">Public by choice:</strong>{' '}
                Active user profiles, projects set to <code>PUBLIC</code>,
                approved discussions/comments, public leaderboard scores, wallets
                marked <code>is_public = true</code> after signature
                verification, and collaborations/launches where all required
                participants have granted public consent.
              </li>
              <li>
                <strong className="text-foreground">
                  Private by default & RLS:
                </strong>{' '}
                Your account email address, unverified/private wallets, pending
                or negotiating collaborations without mutual public consent,
                1:1 direct messages, notification inbox items, block lists, and
                report submissions.
              </li>
            </ul>
          </section>

          <section
            id="sharing"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              5. Infrastructure & Third-Party Processing
            </h2>
            <p className="text-sm leading-7 text-muted">
              PumpTek does <strong className="text-foreground">not</strong> sell
              personal data to advertisers or data brokers. Data is processed
              solely through core infrastructure required to operate the
              platform:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm leading-7 text-muted">
              <li>
                <strong className="text-foreground">Supabase:</strong>{' '}
                Authentication, PostgreSQL database persistence, Storage buckets
                (<code>avatars</code> and <code>project-media</code>), and
                Realtime subscriptions.
              </li>
              <li>
                <strong className="text-foreground">
                  GitHub & Public Blockchain Links:
                </strong>{' '}
                When triggered by a repository owner or OAuth login, PumpTek checks
                GitHub repository ownership via official GitHub APIs. External
                links to repositories, demos, or Pump.fun pages open third-party
                sites governed by their own policies.
              </li>
              <li>
                <strong className="text-foreground">Safety & Legal Compliance:</strong>{' '}
                Moderators and administrators review abuse reports and audit logs
                to stop spam, impersonation, and policy violations.
              </li>
            </ul>
          </section>

          <section
            id="retention"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              6. Data Retention & Your Controls
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm leading-7 text-muted">
              <li>
                Edit your profile bio, links, skills, and collaboration
                availability anytime from{' '}
                <Link href="/dashboard" className="text-mint hover:underline">
                  /dashboard
                </Link>
                .
              </li>
              <li>
                Hide or delete linked Solana wallets anytime inside your
                dashboard wallet panel.
              </li>
              <li>
                Block abusive users directly in conversations to stop further
                direct messages.
              </li>
              <li>
                User-authored projects, discussions, and comments support soft
                deletion (removing them from public views), while historical
                approved <code>agreement_versions</code>, moderation actions, and
                <code>audit_logs</code> are retained to protect dispute
                integrity and platform security.
              </li>
            </ul>
          </section>

          <section
            id="security"
            className="rounded-2xl border border-line bg-panel p-6 sm:p-8 space-y-3"
          >
            <h2 className="text-lg font-semibold text-foreground">
              7. Cookies & Security Practices
            </h2>
            <p className="text-sm leading-7 text-muted">
              PumpTek uses essential HTTP-only authentication session cookies
              managed by Supabase SSR (`@supabase/ssr`) to keep you signed in
              securely and refresh sessions automatically. All external links
              are sanitized against unsafe URL schemes, inputs are validated
              server-side with Zod, uploaded media is size- and MIME-checked,
              and wallet challenges expire within 5 minutes and reject replay.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 pt-2 text-xs">
              <Link
                href="/terms"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 font-medium text-foreground hover:border-mint/50"
              >
                Read Terms of Service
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
